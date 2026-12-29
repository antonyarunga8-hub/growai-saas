import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'reminders.dart';

enum SessionState { loading, signedOut, ready, failed }

/// Who is signed in, which workspace is open, and what the server says they may do.
class Session extends ChangeNotifier {
  Session(this.api) {
    api.onSignedOut = () {
      Reminders.turnOff().ignore();
      notice = 'Your session ended. Please sign in again.';
      _set(SessionState.signedOut);
    };
  }

  final ApiClient api;
  SessionState state = SessionState.loading;
  ThemeMode theme = ThemeMode.system;
  String? notice;
  String error = '';
  Json me = {};
  Json schema = {};

  Json get user => me['user'] as Json;
  Json get workspace => me['workspace'] as Json;
  String get currency => workspace['currency'] as String? ?? 'USD';
  bool get aiReady => (me['services'] as Json)['ai'] == true;
  bool can(String action) => (me['permissions'] as Json)[action] == true;
  Json resource(String key) => (schema['resources'] as Json)[key] as Json;

  Future<void> start() async {
    final prefs = await SharedPreferences.getInstance();
    theme = ThemeMode.values.byName(prefs.getString('theme') ?? 'system');
    await api.restore();
    if (!api.hasSession) return _set(SessionState.signedOut);
    api.workspaceId = prefs.getString('workspace');
    await load();
  }

  Future<void> load() async {
    try {
      try {
        me = await api.get('me') as Json;
      } on ApiException catch (e) {
        // Removed from the workspace that was open last: fall back to the default one.
        if (e.status != 403 || api.workspaceId == null) rethrow;
        api.workspaceId = null;
        me = await api.get('me') as Json;
      }
      api.workspaceId = workspace['id'] as String;
      schema = await api.get('schema') as Json;
      _set(SessionState.ready);
    } on ApiException catch (e) {
      if (!api.hasSession) return;
      error = e.message;
      _set(SessionState.failed);
    }
  }

  /// Refreshes the profile and unread count without leaving the current screen.
  Future<void> refresh() async {
    me = await api.get('me') as Json;
    notifyListeners();
  }

  Future<void> signIn(String email, String password, {String? code}) async {
    await api.signIn(email, password, code: code);
    notice = null;
    await load();
  }

  Future<void> signOut() async {
    await Reminders.turnOff();
    await api.signOut();
    await (await SharedPreferences.getInstance()).remove('workspace');
    me = {};
    _set(SessionState.signedOut);
  }

  Future<void> openWorkspace(String id) async {
    api.workspaceId = id;
    api.clearCache();
    await (await SharedPreferences.getInstance()).setString('workspace', id);
    _set(SessionState.loading);
    await load();
  }

  Future<void> setTheme(ThemeMode mode) async {
    theme = mode;
    notifyListeners();
    await (await SharedPreferences.getInstance()).setString('theme', mode.name);
  }

  void _set(SessionState next) {
    state = next;
    notifyListeners();
  }
}

class SessionScope extends InheritedNotifier<Session> {
  const SessionScope({super.key, required Session session, required super.child}) : super(notifier: session);
  static Session of(BuildContext context) => context.dependOnInheritedWidgetOfExactType<SessionScope>()!.notifier!;

  /// For callbacks, where depending on changes is not allowed.
  static Session read(BuildContext context) => context.getInheritedWidgetOfExactType<SessionScope>()!.notifier!;
}
