import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:growai_app/api.dart';
import 'package:growai_app/main.dart';
import 'package:growai_app/session.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api_test.dart' show MemoryStore, reply;

Map<String, dynamic> me({bool read = true, bool write = true}) => {
      'user': {'id': 'u1', 'name': 'Amina', 'email': 'amina@example.test', 'notificationPreferences': <String, dynamic>{}},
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
