import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:growai_app/api.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class MemoryStore implements TokenStore {
  MemoryStore([this.tokens]);
  Tokens? tokens;
  @override
  Future<Tokens?> read() async => tokens;
  @override
  Future<void> write(Tokens t) async => tokens = t;
  @override
  Future<void> clear() async => tokens = null;
}

http.Response reply(Object body, [int status = 200]) => http.Response(jsonEncode(body), status, headers: {'content-type': 'application/json'});

void main() {
  Future<ApiClient> signedIn(MockClient http, MemoryStore store) async {
    final api = ApiClient(store: store, client: http, baseUrl: 'https://api.test');
    await api.restore();
    return api;
  }

  test('sends the token and the open workspace', () async {
    late http.BaseRequest seen;
    final api = await signedIn(MockClient((r) async { seen = r; return reply({'ok': true}); }), MemoryStore(const Tokens('a1', 'r1')));
    api.workspaceId = 'ws1';
    await api.get('me');
    expect(seen.headers['Authorization'], 'Bearer a1');
    expect(seen.headers['X-Workspace-Id'], 'ws1');
  });

  test('renews an expired token once for requests that fail together', () async {
    var refreshes = 0;
    final store = MemoryStore(const Tokens('old', 'r1'));
    final api = await signedIn(MockClient((r) async {
      if (r.url.path.endsWith('auth/token')) {
        refreshes++;
        expect(jsonDecode(r.body)['refreshToken'], 'r1');
        return reply({'accessToken': 'new', 'refreshToken': 'r2', 'expiresIn': 3600});
      }
      return r.headers['Authorization'] == 'Bearer new' ? reply({'path': r.url.path}) : reply({'error': 'expired'}, 401);
    }), store);
    final results = await Future.wait([api.get('a'), api.get('b'), api.get('c')]);
    expect(results.length, 3);
    expect(refreshes, 1);
    expect(store.tokens!.refresh, 'r2');
  });

  test('ends the session when the server refuses the refresh token', () async {
    var ended = 0;
    final store = MemoryStore(const Tokens('old', 'used'));
    final api = await signedIn(MockClient((_) async => reply({'error': 'Your session has ended'}, 401)), store);
    api.onSignedOut = () => ended++;
    await expectLater(api.get('me'), throwsA(isA<ApiException>()));
    expect(ended, 1);
    expect(store.tokens, isNull);
  });

  test('keeps the session when the phone is offline', () async {
    final store = MemoryStore(const Tokens('a', 'r'));
    final api = await signedIn(MockClient((_) async => throw http.ClientException('no route')), store);
    await expectLater(api.get('me'), throwsA(isA<ApiException>().having((e) => e.offline, 'offline', true)));
    expect(store.tokens, isNotNull);
  });

  test('keeps the last answer per workspace', () async {
    final api = await signedIn(MockClient((r) async => reply({'ws': r.headers['X-Workspace-Id']})), MemoryStore(const Tokens('a', 'r')));
    api.workspaceId = 'one';
    await api.get('posts');
    expect(api.cached('posts'), {'ws': 'one'});
    api.workspaceId = 'two';
    expect(api.cached('posts'), isNull);
  });

  test("shows the server's own message", () async {
    final api = await signedIn(MockClient((_) async => reply({'error': 'Your plan includes 5 scheduled posts', 'code': 'plan_limit'}, 402)), MemoryStore(const Tokens('a', 'r')));
    await expectLater(api.post('posts'), throwsA(isA<ApiException>().having((e) => e.message, 'message', 'Your plan includes 5 scheduled posts').having((e) => e.code, 'code', 'plan_limit')));
  });

  test('sends a large file in parts', () async {
    final sent = <http.Request>[];
    final api = await signedIn(MockClient((r) async { sent.add(r); return reply({'id': 'm1'}); }), MemoryStore(const Tokens('a', 'r')));
    expect(await api.uploadMedia(List.filled(ApiClient.partBytes + 5, 1), 'big.jpg'), {'id': 'm1'});
    expect(sent.map((r) => r.url.path), ['/api/v1/media/parts', '/api/v1/media/parts', '/api/v1/media']);
    expect(sent.take(2).map((r) => r.bodyBytes.length), [ApiClient.partBytes, 5]);
    expect(sent.map((r) => r.url.queryParameters['part']), ['0', '1', null]);
    expect(sent.every((r) => r.headers['Authorization'] == 'Bearer a'), isTrue);
    expect(sent.last.body, contains(sent.first.url.queryParameters['uploadId']!));
  });

  test('plan limits are explained without selling anything', () async {
    final api = ApiClient(store: MemoryStore(), client: MockClient((_) async => reply({'error': "You have used today's 5 generations. They reset at midnight UTC, or upgrade for more. Upgrade now.", 'code': 'plan_limit'}, 402)), baseUrl: 'https://api.test');
    await expectLater(api.get('x'), throwsA(isA<ApiException>().having((e) => e.message, 'message', "You have used today's 5 generations. They reset at midnight UTC.")));
  });
}
