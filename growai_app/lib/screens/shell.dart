import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../session.dart';
import '../widgets.dart';
import 'account.dart';
import 'calendar.dart';
import 'grow.dart';
import 'inbox.dart';
import 'records.dart';
import 'studio.dart';

class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> with WidgetsBindingObserver {
  int _at = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Coming back to the app is when unread counts and permissions are most likely to have changed.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) unawaited(SessionScope.read(context).refresh().catchError((_) {}, test: (e) => e is ApiException));
  }

  @override
  Widget build(BuildContext context) {
    final team = SessionScope.of(context).can('read');
    // Clients only see work that is waiting for them.
    final pages = <(String, IconData, Widget)>[
      if (team) ('Home', Icons.home_outlined, const HomeScreen()),
      ('Calendar', Icons.calendar_month_outlined, const CalendarScreen()),
      if (team) ('Studio', Icons.auto_awesome_outlined, const StudioScreen()),
      if (team) ('Inbox', Icons.inbox_outlined, const InboxScreen()),
      ('More', Icons.menu, const MoreScreen()),
    ];
    final at = _at.clamp(0, pages.length - 1);
    return Scaffold(
      body: pages[at].$3,
      bottomNavigationBar: NavigationBar(selectedIndex: at, onDestinationSelected: (i) => setState(() => _at = i), destinations: [for (final (label, icon, _) in pages) NavigationDestination(icon: Icon(icon), label: label)]),
    );
  }
}

class BellButton extends StatelessWidget {
  const BellButton({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), unread = session.me['unread'] as int? ?? 0;
    return IconButton(
      tooltip: unread > 0 ? '$unread unread notifications' : 'Notifications',
      icon: Badge(isLabelVisible: unread > 0, label: Text('$unread'), child: const Icon(Icons.notifications_outlined)),
      onPressed: () async {
        await open(context, const NotificationsScreen());
        try {
          await session.refresh();
        } on ApiException {
          // The count catches up next time.
        }
      },
    );
  }
}

/// Opens the screen that matches a dashboard address sent by the server, or the web page when there is none here.
Future<void> openHref(BuildContext context, String href) {
  final uri = Uri.parse(href), parts = uri.pathSegments.skip(1).toList();
  final post = uri.queryParameters['post'], conversation = uri.queryParameters['c'], record = uri.queryParameters['id'];
  final Widget? page = switch (parts.isEmpty ? '' : parts.first) {
    'calendar' => post == null ? const CalendarScreen() : PostScreen(id: post),
    'inbox' => conversation == null ? const InboxScreen() : ConversationScreen(id: conversation),
    'cms' when parts.length > 1 && parts[1] == 'content' && record != null => RecordScreen(resource: 'content', id: record),
    'crm' || 'cms' when parts.length > 1 => ModuleScreen(area: parts[0], module: parts[1], view: uri.queryParameters['view']),
    'studio' when parts.length > 1 => ToolScreen(tool: parts[1], initial: uri.queryParameters),
    'studio' => const StudioScreen(),
    'analytics' => const AnalyticsScreen(),
    'director' => const DirectorScreen(),
    'reports' => const ReportsScreen(),
    'bio' => const BioScreen(),
    'automations' => const AutomationsScreen(),
    'social' => const SocialScreen(),
    'support' => const SupportScreen(),
    _ => null,
  };
  return page == null ? openWeb(context, href) : open(context, page);
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    return LoadedPage(
      title: session.workspace['name'] as String,
      path: 'analytics?days=30',
      actions: const [BellButton()],
      fab: session.can('write') ? (context, reload) => FloatingActionButton.extended(onPressed: () async { if (await open(context, const PostEditor())) await reload(); }, icon: const Icon(Icons.add), label: const Text('New post')) : null,
      children: (context, data, _) {
        final o = data as Json, publishing = o['publishing'] as Json, revenue = o['revenue'] as Json;
        final gained = [for (final p in o['platforms'] as List) (p as Json)['followersGained'] as num?].whereType<num>();
        final next = (o['recommendations'] as List).cast<Json>();
        return [
          StatRow([
            ('Posts, 30 days', number(publishing['published'] as num)),
            ('Followers gained', gained.isEmpty ? '—' : number(gained.reduce((a, b) => a + b))),
            ('New contacts', number((o['crm'] as Json)['newContacts'] as num)),
            ('Revenue', money(revenue['cents'] as num, session.currency)),
          ]),
          Panel(title: 'What to do next', children: [
            if (next.isEmpty) const Muted('You are on top of everything we can measure.'),
            for (final r in next) ListTile(contentPadding: EdgeInsets.zero, title: Text(r['title'] as String), subtitle: Text(r['because'] as String), trailing: const Icon(Icons.chevron_right), onTap: () => openHref(context, r['href'] as String)),
          ]),
          Panel(title: 'This rhythm', children: [Text('On target in ${publishing['weeksOnTarget']} of ${(publishing['weeks'] as List).length} weeks, aiming for ${publishing['weeklyTarget']} posts a week.')]),
        ];
      },
    );
  }
}

class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), team = session.can('read');
    Widget go(IconData icon, String label, Widget page) => ListTile(leading: Icon(icon), title: Text(label), trailing: const Icon(Icons.chevron_right), onTap: () => open(context, page));
    Widget heading(String text) => Padding(padding: const EdgeInsets.fromLTRB(16, 20, 16, 4), child: Text(text, style: Theme.of(context).textTheme.titleSmall));
    List<Widget> modules(String area) => [for (final m in (session.schema[area] as List).cast<Json>()) go(area == 'crm' ? Icons.people_outline : Icons.description_outlined, m['title'] as String, ModuleScreen(area: area, module: m['key'] as String))];
    return Scaffold(
      appBar: AppBar(title: const Text('More'), actions: const [BellButton()]),
      body: ListView(children: [
        if (team) ...[
          heading('Grow'),
          go(Icons.bar_chart, 'Analytics', const AnalyticsScreen()),
          go(Icons.explore_outlined, 'Marketing director', const DirectorScreen()),
          go(Icons.visibility_outlined, 'Competitors', const CompetitorsScreen()),
        ],
        go(Icons.summarize_outlined, 'Reports', const ReportsScreen()),
        if (team) ...[
          heading('Relationships'),
          ...modules('crm'),
          heading('Content'),
          ...modules('cms'),
          go(Icons.photo_library_outlined, 'Media', const MediaScreen()),
          heading('Earn and automate'),
          go(Icons.link, 'Bio page', const BioScreen()),
          go(Icons.bolt_outlined, 'Automations', const AutomationsScreen()),
          go(Icons.share_outlined, 'Social accounts', const SocialScreen()),
        ],
        heading('Account'),
        go(Icons.school_outlined, 'Academy', const AcademyScreen()),
        go(Icons.help_outline, 'Support', const SupportScreen()),
        go(Icons.settings_outlined, 'Settings', const SettingsScreen()),
        const SizedBox(height: 24),
      ]),
    );
  }
}
