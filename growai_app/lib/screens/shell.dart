import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../brand.dart';
import '../format.dart';
import '../reminders.dart';
import '../session.dart';
import '../widgets.dart';
import 'account.dart';
import 'calendar.dart';
import 'grow.dart';
import 'inbox.dart';
import 'insight.dart';
import 'plan.dart';
import 'records.dart';
import 'studio.dart';
import 'team.dart';
import 'tours.dart';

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
    Reminders.tapped.addListener(_openReminder);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(Reminders.sync(SessionScope.read(context).api).then((_) => _openReminder()));
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    Reminders.tapped.removeListener(_openReminder);
    super.dispose();
  }

  void _openReminder() {
    final href = Reminders.tapped.value;
    if (href == null || !mounted) return;
    Reminders.tapped.value = null;
    unawaited(openHref(context, href));
  }

  /// Coming back to the app is when unread counts and permissions are most likely to have changed.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state != AppLifecycleState.resumed) return;
    final session = SessionScope.read(context);
    unawaited(session.refresh().catchError((_) {}, test: (e) => e is ApiException));
    unawaited(Reminders.sync(session.api));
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
Future<void> openHref(BuildContext context, String href) async {
  final uri = Uri.parse(href), parts = uri.pathSegments.skip(1).toList();
  final post = uri.queryParameters['post'], conversation = uri.queryParameters['c'], record = uri.queryParameters['id'];
  final query = uri.queryParameters, section = parts.length > 1 ? parts[1] : null;
  if (uri.path == '/dashboard') return Navigator.popUntil(context, (route) => route.isFirst);
  if (record != null && (parts.first == 'crm' || parts.first == 'cms') && section != null) {
    final views = ((SessionScope.read(context).schema[parts.first] as List).cast<Json>().where((m) => m['key'] == section).firstOrNull?['views'] as List?)?.cast<Json>();
    final view = views?.where((v) => (v['label'] as String).toLowerCase().replaceAll(RegExp(r'\W+'), '-') == query['view']).firstOrNull ?? views?.firstOrNull;
    if (view != null) {
      await open(context, RecordScreen(resource: view['resource'] as String, id: record));
      return;
    }
  }
  final Widget? page = switch (parts.isEmpty ? '' : parts.first) {
    'calendar' => post == null ? const CalendarScreen() : PostScreen(id: post),
    'inbox' => conversation == null ? const InboxScreen() : ConversationScreen(id: conversation),
    'crm' || 'cms' when parts.length > 1 => ModuleScreen(area: parts[0], module: parts[1], view: uri.queryParameters['view']),
    'crm' => const CrmOverviewScreen(),
    'team' => query['task'] == null ? const AiTeamScreen() : AgentTaskScreen(id: query['task']!),
    'plan' => PlanScreen(plan: query['plan'], brief: query['brief'], tab: query['tab']),
    'help' => const ToursScreen(),
    'academy' => const AcademyScreen(),
    'media' => const MediaScreen(),
    'competitors' => const CompetitorsScreen(),
    'notifications' => const NotificationsScreen(),
    'settings' when section == 'security' => const SecurityScreen(),
    'settings' when section == 'workspace' && SessionScope.read(context).can('manage') => const WorkspaceScreen(),
    'settings' when section == 'team' => const TeamScreen(),
    'settings' when section == null || section == 'profile' || section == 'notifications' => const SettingsScreen(),
    'studio' when parts.length > 1 => ToolScreen(tool: parts[1], initial: uri.queryParameters),
    'studio' => const StudioScreen(),
    'analytics' when query['tab'] == 'objectives' => const ObjectivesScreen(),
    'analytics' => const AnalyticsScreen(),
    'director' => const DirectorScreen(),
    'reports' => const ReportsScreen(),
    'bio' => const BioScreen(),
    'automations' => const AutomationsScreen(),
    'social' => const SocialScreen(),
    'support' => const SupportScreen(),
    _ => null,
  };
  await (page == null ? openWeb(context, href) : open(context, page));
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    return LoadedPage(
      title: session.workspace['name'] as String,
      path: 'analytics?days=30',
      help: 'dashboard',
      actions: const [BellButton()],
      fab: session.can('write') ? (context, reload) => FloatingActionButton.extended(onPressed: () async { if (await open(context, const PostEditor())) await reload(); }, icon: const Icon(Icons.add), label: const Text('New post')) : null,
      children: (context, data, _) {
        final o = data as Json, publishing = o['publishing'] as Json, revenue = o['revenue'] as Json;
        final gained = [for (final p in o['platforms'] as List) (p as Json)['followersGained'] as num?].whereType<num>();
        final next = (o['recommendations'] as List).cast<Json>();
        return [
          if (session.user['onboardedAt'] == null) const _Welcome(),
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

/// Shown until the person has set up their brand or chosen not to.
class _Welcome extends StatelessWidget {
  const _Welcome();
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    Future<void> finish() => attempt(context, () async {
          await session.api.send('PATCH', 'me', body: {'onboarded': true});
          await session.refresh();
        });
    return Panel(title: 'Welcome to GrowAI', children: [
      const Align(alignment: Alignment.centerLeft, child: BrandMark(size: 40)),
      const SizedBox(height: 12),
      const Text('Tell it about your niche and audience so suggestions fit you, then take a two-minute tour.'),
      const SizedBox(height: 8),
      Wrap(spacing: 8, children: [
        if (session.can('manage')) FilledButton(onPressed: () => open(context, const WorkspaceScreen()), child: const Text('Describe your brand')),
        OutlinedButton(onPressed: () => open(context, const TourScreen(id: 'welcome')), child: const Text('Take the tour')),
        TextButton(onPressed: finish, child: const Text('Done')),
      ]),
    ]);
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
      appBar: AppBar(title: const BrandLogo(height: 28), actions: const [BellButton()]),
      body: ListView(children: [
        if (team) ...[
          heading('Grow'),
          go(Icons.date_range_outlined, '90-day plan', const PlanScreen()),
          go(Icons.groups_outlined, 'AI marketing team', const AiTeamScreen()),
          go(Icons.bar_chart, 'Analytics', const AnalyticsScreen()),
          go(Icons.explore_outlined, 'Marketing director', const DirectorScreen()),
          go(Icons.visibility_outlined, 'Competitors', const CompetitorsScreen()),
        ],
        go(Icons.summarize_outlined, 'Reports', const ReportsScreen()),
        if (team) ...[
          heading('Relationships'),
          go(Icons.insights_outlined, 'CRM overview', const CrmOverviewScreen()),
          ...modules('crm'),
          heading('Content'),
          ...modules('cms'),
          go(Icons.photo_library_outlined, 'Media', const MediaScreen()),
          heading('Earn and automate'),
          go(Icons.link, 'Bio page', const BioScreen()),
          go(Icons.bolt_outlined, 'Automations', const AutomationsScreen()),
          go(Icons.share_outlined, 'Social accounts', const SocialScreen()),
        ],
        heading('Help and account'),
        go(Icons.explore_outlined, 'Guided tours', const ToursScreen()),
        go(Icons.school_outlined, 'Academy', const AcademyScreen()),
        go(Icons.help_outline, 'Support', const SupportScreen()),
        go(Icons.settings_outlined, 'Settings', const SettingsScreen()),
        const SizedBox(height: 24),
      ]),
    );
  }
}
