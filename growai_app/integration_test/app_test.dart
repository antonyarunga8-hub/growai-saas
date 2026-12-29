import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:growai_app/api.dart';
import 'package:growai_app/main.dart' as app;
import 'package:growai_app/screens/shell.dart';
import 'package:growai_app/session.dart';
import 'package:integration_test/integration_test.dart';

const email = String.fromEnvironment('EMAIL'), password = String.fromEnvironment('PASSWORD');

/// Runs the real app on a real device or simulator against a real server, and photographs what it shows.
/// Nothing is mocked. The account and its example records are made by tests/snapshots/seed.ts.
void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('the main journeys work against a real server', (tester) async {
    Future<void> settle([int seconds = 20]) async {
      final end = DateTime.now().add(Duration(seconds: seconds));
      await tester.pump(const Duration(milliseconds: 400));
      while (DateTime.now().isBefore(end)) {
        await tester.pump(const Duration(milliseconds: 100));
        if (find.byType(CircularProgressIndicator).evaluate().isEmpty) break;
      }
      await tester.pump(const Duration(milliseconds: 700));
    }

    Future<void> waitFor(Finder what) async {
      final end = DateTime.now().add(const Duration(seconds: 40));
      while (what.evaluate().isEmpty && DateTime.now().isBefore(end)) {
        await tester.pump(const Duration(milliseconds: 200));
      }
      final seen = find.byType(Text).evaluate().map((e) => (e.widget as Text).data).whereType<String>().join(' | ');
      expect(what, findsWidgets, reason: 'On the screen: $seen');
    }

    Future<void> shot(String name) async {
      FocusManager.instance.primaryFocus?.unfocus();
      await tester.pump(const Duration(milliseconds: 600));
      await binding.takeScreenshot(name);
    }

    app.main();
    await settle();
    if (Platform.isAndroid) await binding.convertFlutterSurfaceToImage();
    await waitFor(find.text('Create account'));
    await shot('sign-in');
    await tester.enterText(find.widgetWithText(TextFormField, 'Email'), email);
    await tester.enterText(find.widgetWithText(TextFormField, 'Password'), password);
    FocusManager.instance.primaryFocus?.unfocus();
    await tester.pump(const Duration(seconds: 1));
    final signIn = find.widgetWithText(FilledButton, 'Sign in');
    await tester.ensureVisible(signIn);
    await tester.tap(signIn);
    await waitFor(find.byType(Shell));
    await settle();
    await shot('dashboard');

    await tester.tap(find.text('More'));
    await settle();
    await shot('navigation');

    BuildContext here() => tester.element(find.byType(Scaffold).last);
    Future<void> visit(String href, String name, {String? expects}) async {
      openHref(here(), href).ignore();
      await settle();
      if (expects != null) await waitFor(find.textContaining(expects));
      expect(find.text('Try again'), findsNothing, reason: '$href failed to load');
      await shot(name);
    }

    Future<void> back() async {
      Navigator.of(here()).popUntil((r) => r.isFirst);
      await settle();
    }

    for (final (href, name, text) in const [
      ('/dashboard/plan', 'plan', 'Week'),
      ('/dashboard/plan?tab=reviews', 'plan-reviews', 'Measure'),
      ('/dashboard/team', 'ai-team', 'Latest assignments'),
      ('/dashboard/crm', 'crm-overview', 'Contacts by stage'),
      ('/dashboard/crm/creator', 'crm-contacts', 'Example'),
      ('/dashboard/crm/campaigns', 'campaigns', 'Example'),
      ('/dashboard/cms/content', 'cms-content', 'Example'),
      ('/dashboard/calendar', 'calendar', null),
      ('/dashboard/analytics', 'analytics', 'Posts published'),
      ('/dashboard/automations', 'automations', null),
      ('/dashboard/media', 'media', 'used'),
      ('/dashboard/competitors', 'empty-state', 'Nobody tracked yet'),
      ('/dashboard/help', 'tutorials', 'Find your way around'),
      ('/dashboard/settings/security', 'security', 'Two-step sign-in'),
      ('/dashboard/settings', 'settings', 'Appearance'),
    ]) {
      await visit(href, name, expects: text);
      await back();
    }

    // A record made on the phone is stored by the server and is there when read again.
    openHref(here(), '/dashboard/crm/creator').ignore();
    await settle();
    await tester.tap(find.byTooltip('Add contact'));
    await settle();
    await tester.tap(find.text('Save'), warnIfMissed: false);
    await tester.pump();
    final name = 'Example made on ${Platform.operatingSystem}';
    await tester.enterText(find.widgetWithText(TextFormField, 'Name *'), name);
    await shot('contact-form');
    await tester.scrollUntilVisible(find.text('Save'), 300, scrollable: find.byType(Scrollable).last);
    await tester.tap(find.text('Save'));
    await settle();
    final session = SessionScope.read(here());
    final found = await session.api.get('r/contacts?q=${Uri.encodeQueryComponent(name)}') as Json;
    expect(found['total'], 1);
    await back();

    // A tour can be stopped and keeps its place on the server.
    openHref(here(), '/dashboard/help').ignore();
    await settle();
    await tester.tap(find.widgetWithText(OutlinedButton, 'Start').first);
    await settle();
    await tester.tap(find.text('Next'));
    await settle();
    await shot('tutorial-step');
    await tester.tap(find.text('Stop'));
    await settle();
    final tours = await session.api.get('tutorials') as Json;
    expect(((tours['progress'] as List).first as Json)['step'], 1);
    await back();

    await session.setTheme(ThemeMode.dark);
    await settle();
    await shot('dashboard-dark');
    await session.setTheme(ThemeMode.system);

    // Signing out removes the tokens from the phone.
    await session.signOut();
    await waitFor(find.text('Create account'));
    expect(await SecureTokenStore().read(), isNull);
  }, timeout: const Timeout(Duration(minutes: 12)));
}
