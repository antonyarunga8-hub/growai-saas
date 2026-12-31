import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;

typedef Json = Map<String, dynamic>;

/// Set with `--dart-define=API_URL=https://...`. The default reaches a development
/// server on the host machine from the Android emulator.
const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://10.0.2.2:3000');

class ApiException implements Exception {
  const ApiException(this.message, {this.status = 0, this.code});
  final String message;
  final int status;
  final String? code;
  bool get offline => status == 0;
  @override
  String toString() => message;
}

class Tokens {
  const Tokens(this.access, this.refresh);
  final String access;
  final String refresh;
}

abstract class TokenStore {
  Future<Tokens?> read();
  Future<void> write(Tokens tokens);
  Future<void> clear();
}

/// Keychain on iOS, Keystore-backed encryption on Android.
class SecureTokenStore implements TokenStore {
  static const _storage = FlutterSecureStorage(aOptions: AndroidOptions(encryptedSharedPreferences: true));
  @override
  Future<Tokens?> read() async {
    final access = await _storage.read(key: 'access');
    final refresh = await _storage.read(key: 'refresh');
    return access == null || refresh == null ? null : Tokens(access, refresh);
  }

  @override
  Future<void> write(Tokens tokens) async {
    await _storage.write(key: 'access', value: tokens.access);
    await _storage.write(key: 'refresh', value: tokens.refresh);
  }

  @override
  Future<void> clear() => _storage.deleteAll();
}

/// Talks to the same `/api/v1` as the web app, so permissions, limits and rules are the server's.
class ApiClient {
  ApiClient({required this.store, http.Client? client, this.baseUrl = apiUrl, this.onSignedOut}) : _http = client ?? http.Client();

  final TokenStore store;
  final String baseUrl;
  final http.Client _http;

  /// Called when the server has ended the session, not when the phone is offline.
  void Function()? onSignedOut;
  String? workspaceId;
  Tokens? _tokens;
  Future<void>? _refreshing;
  final Map<String, dynamic> _cache = {};

  bool get hasSession => _tokens != null;
  Future<void> restore() async => _tokens = await store.read();
  Map<String, String> get headers => {
        if (_tokens != null) 'Authorization': 'Bearer ${_tokens!.access}',
        if (workspaceId != null) 'X-Workspace-Id': workspaceId!,
      };
  Uri uri(String path) => Uri.parse('$baseUrl/api/v1/$path');

  /// The last good answer for [path], kept in memory only, for showing while offline.
  dynamic cached(String path) => _cache['$workspaceId $path'];
  void clearCache() => _cache.clear();

  Future<dynamic> get(String path) => send('GET', path);
  Future<dynamic> post(String path, [Object? body, Duration? timeout]) => send('POST', path, body: body ?? const <String, dynamic>{}, timeout: timeout);

  Future<dynamic> send(String method, String path, {Object? body, Duration? timeout, bool authenticated = true}) async {
    final key = '$workspaceId $path';
    final res = await _authorized(
      () {
        final req = http.Request(method, uri(path));
        if (authenticated) req.headers.addAll(headers);
        if (body != null) {
          req.headers['Content-Type'] = 'application/json';
          req.body = jsonEncode(body);
        }
        return req;
      },
      timeout ?? const Duration(seconds: 30),
      authenticated,
    );
    final data = _decode(res);
    if (method == 'GET') _cache[key] = data;
    return data;
  }

  /// The server's PART_BYTES. Some hosts refuse larger requests, so bigger files go in parts.
  static const partBytes = 4 * 1024 * 1024;

  Future<dynamic> uploadMedia(List<int> bytes, String filename) async {
    if (bytes.length <= partBytes) {
      return _upload(() => http.MultipartRequest('POST', uri('media'))..files.add(http.MultipartFile.fromBytes('file', bytes, filename: filename)));
    }
    if (bytes.length > 25 * 1024 * 1024) throw const ApiException('Files can be up to 25 MB', status: 413, code: 'too_large');
    final random = Random.secure();
    final id = List.generate(32, (_) => random.nextInt(16).toRadixString(16)).join();
    final parts = (bytes.length / partBytes).ceil();
    for (var n = 0; n < parts; n++) {
      final part = bytes.sublist(n * partBytes, min((n + 1) * partBytes, bytes.length));
      await _upload(() => http.Request('POST', uri('media/parts?uploadId=$id&part=$n'))
        ..headers['Content-Type'] = 'application/octet-stream'
        ..bodyBytes = part);
    }
    return _upload(() => http.MultipartRequest('POST', uri('media'))..fields.addAll({'uploadId': id, 'parts': '$parts', 'name': filename}));
  }

  Future<dynamic> _upload(http.BaseRequest Function() build) async => _decode(await _authorized(() => build()..headers.addAll(headers), const Duration(seconds: 120), true));

  Future<void> signIn(String email, String password, {String? code}) async {
    final data = await send('POST', 'auth/token', body: {'grant': 'password', 'email': email, 'password': password, 'device': 'GrowAI mobile', if (code != null) 'code': code}, authenticated: false);
    await _save(data as Json);
  }

  /// Signs out on this phone even when the server cannot be reached.
  Future<void> signOut() async {
    final refresh = _tokens?.refresh;
    if (refresh != null) {
      try {
        await send('DELETE', 'auth/token', body: {'refreshToken': refresh}, authenticated: false, timeout: const Duration(seconds: 5));
      } on ApiException {
        // The refresh token expires on its own.
      }
    }
    await forget();
  }

  Future<void> forget() async {
    _tokens = null;
    workspaceId = null;
    clearCache();
    await store.clear();
  }

  Future<void> _save(Json data) async {
    _tokens = Tokens(data['accessToken'] as String, data['refreshToken'] as String);
    await store.write(_tokens!);
  }

  Future<http.Response> _authorized(http.BaseRequest Function() build, Duration timeout, bool authenticated) async {
    final used = _tokens?.access;
    final res = await _transmit(build(), timeout);
    if (res.statusCode != 401 || !authenticated || used == null) return res;
    // Another request may already have renewed the token while this one was in flight.
    if (_tokens?.access == used) {
      _refreshing ??= _refresh().whenComplete(() => _refreshing = null);
      await _refreshing;
    }
    if (_tokens == null) return res;
    return _transmit(build(), timeout);
  }

  /// One at a time: a refresh token works once, and using it twice ends the session.
  Future<void> _refresh() async {
    final current = _tokens;
    if (current == null) return;
    final req = http.Request('POST', uri('auth/token'))
      ..headers['Content-Type'] = 'application/json'
      ..body = jsonEncode({'grant': 'refresh', 'refreshToken': current.refresh});
    final res = await _transmit(req, const Duration(seconds: 30));
    if (res.statusCode == 200) {
      await _save(_decode(res) as Json);
    } else if (res.statusCode == 401) {
      await forget();
      onSignedOut?.call();
    } else {
      _decode(res);
    }
  }

  Future<http.Response> _transmit(http.BaseRequest req, Duration timeout) async {
    try {
      return await http.Response.fromStream(await _http.send(req).timeout(timeout)).timeout(timeout);
    } on TimeoutException {
      throw const ApiException('The server took too long to answer. Try again.');
    } on http.ClientException {
      throw const ApiException('You appear to be offline. Check your connection and try again.');
    }
  }

  dynamic _decode(http.Response res) {
    dynamic data;
    try {
      data = res.body.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
    } on FormatException {
      data = null;
    }
    if (res.statusCode >= 200 && res.statusCode < 300) return data;
    final error = data is Map ? data : const {};
    var message = error['error'] as String? ?? 'Something went wrong. Please try again.';
    // Plans are not sold in the app, and the stores do not allow pointing to a purchase elsewhere.
    if (error['code'] == 'plan_limit') message = message.replaceAll(RegExp(r',? or upgrade[^.]*'), '').replaceAll(RegExp(r'\s*Upgrade[^.]*\.'), '');
    throw ApiException(message, status: res.statusCode, code: error['code'] as String?);
  }
}
