import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:growai_app/api.dart';
import 'package:growai_app/main.dart';
import 'package:growai_app/reminders.dart';
import 'package:growai_app/screens/shell.dart';
import 'package:growai_app/session.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api_test.dart' show MemoryStore, reply;

Map<String, dynamic> me({bool read = true, bool write = true}) => {
      'user': {'id': 'u1', 'name': 'Amina', 'email': 'amina@example.test', 'onboardedAt': '2026-01-01T00:00:00Z', 'hasPassword': true, 'mfa': false, 'notificationPreferences': <String, dynamic>{}},
      'workspace': {'id': 'ws1', 'name': 'Kitchen', 'currency': 'KES', 'platforms': ['Instagram'], 'weeklyPosts': 3, 'requireApproval': false},
      'workspaces': [{'id': 'ws1', 'name': 'Kitchen', 'role': 'OWNER'}],
      'notificationCategories': <dynamic>[], 'plan': 'FREE', 'unread': 0, 'services': {'ai': true},
      'permissions': {'review': true, 'read': read, 'write': write, 'approve': true, 'manage': read, 'owner': read},
    };
const schema = {
  'crm': [{'key': 'creator', 'title': 'Creator CRM', 'views': [{'label': 'People', 'resource': 'contacts'}]}],
  'cms': <dynamic>[], 'tools': <dynamic>[], 'platforms': ['Instagram'], 'capabilities': <String, dynamic>{},
  'resources': {
    'contacts': {
      'key': 'contacts', 'label': 'Contact', 'plural': 'Contacts', 'title': 'name', 'board': 'stage', 'empty': 'Nobody yet',
      'fields': [
        {'name': 'name', 'label': 'Name', 'type': 'text', 'required': true, 'list': true},
        {'name': 'stage', 'label': 'Stage', 'type': 'select', 'options': ['lead', 'customer'], 'default': 'lead', 'list': true},
      ],
    },
  },
};
const overview = {
  'publishing': {'published': 4, 'weeksOnTarget': 1, 'weeks': <dynamic>[], 'weeklyTarget': 3},
  'platforms': <dynamic>[], 'crm': {'newContacts': 2}, 'revenue': {'cents': 125000}, 'recommendations': <dynamic>[],
};

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  Future<Session> launch(WidgetTester tester, Future<http.Response> Function(http.Request) server, {Tokens? tokens}) async {
    final session = Session(ApiClient(store: MemoryStore(tokens), client: MockClient(server), baseUrl: 'https://api.test'));
    await tester.pumpWidget(GrowAIApp(session: session));
    await session.start();
    await tester.pumpAndSettle();
    return session;
  }

  Future<http.Response> Function(http.Request) server({bool read = true, void Function(http.Request)? onPost}) => (r) async {
        final path = r.url.path.replaceFirst('/api/v1/', '');
        if (r.method == 'POST' && path != 'auth/token') onPost?.call(r);
        return switch (path) {
          'auth/token' => reply({'accessToken': 'a', 'refreshToken': 'r', 'expiresIn': 3600}),
          'me' => reply(me(read: read, write: read)),
          'schema' => reply(schema),
          'analytics' => reply(overview),
          'posts' => reply({'items': <dynamic>[]}),
          'r/contacts' => reply(r.method == 'POST' ? {'id': 'c1'} : {'items': <dynamic>[], 'total': 0}),
          _ => reply({'error': 'Not found'}, 404),
        };
      };

  testWidgets('signing in needs the server and leads to real figures', (tester) async {
    await launch(tester, server());
    expect(find.text('Sign in'), findsWidgets);
    await tester.enterText(find.widgetWithText(TextFormField, 'Email'), 'amina@example.test');
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'a-test-password');
    await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.pumpAndSettle();
    expect(find.text('Kitchen'), findsOneWidget);
    expect(find.text('KES 1,250'), findsOneWidget);
  });

  testWidgets('a refused sign-in stays on the form and says why', (tester) async {
    await launch(tester, (_) async => reply({'error': 'Email or password is incorrect'}, 401));
    await tester.enterText(find.widgetWithText(TextFormField, 'Email'), 'amina@example.test');
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'wrong');
    await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.pumpAndSettle();
    expect(find.text('Email or password is incorrect'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Sign in'), findsOneWidget);
  });

  testWidgets('clients only get the calendar', (tester) async {
    await launch(tester, server(read: false), tokens: const Tokens('a', 'r'));
    expect(find.text('Calendar'), findsWidgets);
    expect(find.text('Studio'), findsNothing);
    expect(find.text('Inbox'), findsNothing);
  });

  testWidgets('two-step sign-in asks for a code after the password', (tester) async {
    final bodies = <String>[];
    await launch(tester, (r) async {
      if (!r.url.path.endsWith('auth/token')) return server()(r);
      bodies.add(r.body);
      return r.body.contains('"code":"123456"') ? reply({'accessToken': 'a', 'refreshToken': 'r', 'expiresIn': 3600}) : reply({'error': 'Enter the code', 'code': 'mfa_required'}, 401);
    });
    await tester.enterText(find.widgetWithText(TextFormField, 'Email'), 'amina@example.test');
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), 'a-test-password');
    await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.pumpAndSettle();
    await tester.enterText(find.widgetWithText(TextFormField, 'Code'), '123456');
    await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.pumpAndSettle();
    expect(bodies, hasLength(2));
    expect(find.text('Kitchen'), findsOneWidget);
  });

  Future<void> goTo(WidgetTester tester, String href) async {
    openHref(tester.element(find.byType(Shell)), href).ignore();
    await tester.pumpAndSettle();
  }

  testWidgets('only the ticked proposals of an AI assignment are approved', (tester) async {
    final posted = <String>[];
    Map<String, dynamic> action(String id, String title) => {'id': id, 'type': 'create_content', 'label': 'Save a content draft', 'consequential': false, 'status': 'proposed', 'input': {'title': title}};
    await launch(tester, (r) async {
      if (!r.url.path.endsWith('team/t1')) return server()(r);
      if (r.method == 'POST') posted.add(r.body);
      return reply({'id': 't1', 'title': 'Write copy', 'roleName': 'Copywriter', 'status': posted.isEmpty ? 'awaiting_approval' : 'completed', 'createdAt': '2026-01-01T00:00:00Z', 'summary': 'Two drafts', 'findings': <dynamic>[], 'children': <dynamic>[], 'actions': [action('1', 'First'), action('2', 'Second')]});
    }, tokens: const Tokens('a', 'r'));
    await goTo(tester, '/dashboard/team?task=t1');
    await tester.tap(find.byType(Checkbox).last);
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Carry out 1 of 2'), 200, scrollable: find.byType(Scrollable).last);
    await tester.tap(find.text('Carry out 1 of 2'));
    await tester.pumpAndSettle();
    expect(posted.single, '{"action":"review","approve":["1"]}');
  });

  testWidgets('a tour keeps its place on the server and can be finished', (tester) async {
    final posted = <String>[];
    await launch(tester, (r) async {
      if (!r.url.path.endsWith('tutorials')) return server()(r);
      if (r.method == 'POST') posted.add(r.body);
      return reply({'progress': <dynamic>[], 'facts': {'posts': false}, 'tutorials': [{'id': 'dashboard', 'title': 'Read your dashboard', 'summary': 's', 'href': '/dashboard', 'goal': {'fact': 'posts', 'label': 'Schedule a post'}, 'steps': [{'title': 'One', 'body': 'Web words', 'mobile': 'Phone words'}, {'title': 'Two', 'body': 'b'}]}]});
    }, tokens: const Tokens('a', 'r'));
    await tester.tap(find.byTooltip('Help for this screen'));
    await tester.pumpAndSettle();
    expect(find.text('Phone words'), findsOneWidget);
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();
    expect(find.text('Still to do: schedule a post.'), findsOneWidget);
    await tester.tap(find.text('Finish'));
    await tester.pumpAndSettle();
    expect(posted, ['{"tutorialId":"dashboard","step":1,"status":"started"}', '{"tutorialId":"dashboard","step":1,"status":"completed"}']);
    expect(find.text('Kitchen'), findsOneWidget);
  });

  test('reminders cover only what the person must do, and say nothing private', () {
    final now = DateTime.utc(2026, 1, 10);
    final plan = Reminders.plan([
      {'id': 'p1', 'mode': 'reminder', 'scheduledAt': '2026-01-12T09:00:00Z', 'content': 'Secret launch'},
      {'id': 'p2', 'mode': 'auto', 'scheduledAt': '2026-01-12T09:00:00Z'},
      {'id': 'p3', 'mode': 'reminder', 'scheduledAt': '2026-01-01T09:00:00Z'},
    ], [{'id': 't1', 'title': 'Call Bea', 'dueAt': '2026-01-20T00:00:00Z'}, {'id': 't2', 'title': 'No date', 'dueAt': null}], now);
    expect(plan, hasLength(2));
    expect(plan.first.$4, '/dashboard/calendar?post=p1');
    expect('$plan', isNot(anyOf(contains('Secret'), contains('Bea'))));
  });

  for (final (name, size, scale) in [('a small phone with large text', const Size(320, 568), 1.6), ('a tablet', const Size(1024, 1366), 1.0)]) {
    testWidgets('fits $name', (tester) async {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1;
      tester.platformDispatcher.textScaleFactorTestValue = scale;
      addTearDown(tester.view.reset);
      addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
      // An overflow or other layout error fails the test by itself.
      await launch(tester, server(), tokens: const Tokens('a', 'r'));
      await tester.tap(find.text('More'));
      await tester.pumpAndSettle();
      await goTo(tester, '/dashboard/crm/creator');
      await tester.tap(find.byTooltip('Add contact'));
      await tester.pumpAndSettle();
      expect(find.text('Name *'), findsWidgets);
    });
  }

  testWidgets('being offline at launch offers a retry and keeps the session', (tester) async {
    final session = await launch(tester, (_) async => throw http.ClientException('down'), tokens: const Tokens('a', 'r'));
    expect(find.text('Try again'), findsOneWidget);
    expect(session.api.hasSession, isTrue);
  });

  testWidgets('a CRM form is built from the schema and checks required fields', (tester) async {
    final posted = <String>[];
    await launch(tester, server(onPost: (r) => posted.add(r.body)), tokens: const Tokens('a', 'r'));
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Creator CRM'), 200, scrollable: find.byType(Scrollable).first);
    await tester.tap(find.text('Creator CRM'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Add contact'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(find.text('This is needed'), findsOneWidget);
    expect(posted, isEmpty);
    await tester.enterText(find.widgetWithText(TextFormField, 'Name *'), 'Wanjiru');
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    expect(posted.single, '{"name":"Wanjiru","stage":"lead"}');
  });
}
