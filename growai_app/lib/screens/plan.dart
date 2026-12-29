import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../forms.dart';
import '../session.dart';
import '../widgets.dart';
import 'calendar.dart';
import 'records.dart';
import 'team.dart';

/// The 90-day plans of the open workspace, opening on the active one.
class PlanScreen extends StatefulWidget {
  const PlanScreen({super.key, this.plan, this.brief, this.tab});
  final String? plan, brief, tab;
  @override
  State<PlanScreen> createState() => _PlanScreenState();
}

class _PlanScreenState extends State<PlanScreen> {
  late String? _plan = widget.plan;
  late String? _brief = widget.brief;
  int _version = 0;

  Future<void> _create() async {
    if (await open(context, const RecordForm(resource: 'quarters', preset: {'status': 'active'})) && mounted) {
      setState(() {
        _plan = null;
        _version++;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final write = SessionScope.of(context).can('write');
    Widget frame(Widget body) => Scaffold(appBar: AppBar(title: const Text('90-day plan')), body: body);
    return Loader(
      key: ValueKey(_version),
      path: 'quarters',
      frame: frame,
      builder: (context, data, _) {
        final plans = ((data as Json)['items'] as List).cast<Json>();
        if (plans.isEmpty) {
          return frame(ListView(padding: const EdgeInsets.all(16), children: [
            const EmptyNote('No plan yet', body: 'Set a goal, choose your themes and channels, then lay out thirteen weeks of briefs.'),
            if (write) FilledButton(onPressed: _create, child: const Text('Create a 90-day plan')),
          ]));
        }
        final chosen = plans.where((p) => p['id'] == _plan).firstOrNull ?? plans.where((p) => p['status'] == 'active').firstOrNull ?? plans.first;
        return Loader(
          key: ValueKey(chosen['id']),
          path: 'quarters/${chosen['id']}',
          frame: frame,
          builder: (context, detail, reload) {
            final d = detail as Json, linked = _brief;
            if (linked != null) {
              _brief = null;
              WidgetsBinding.instance.addPostFrameCallback((_) async {
                if (!mounted) return;
                await open(this.context, BriefScreen(quarterId: chosen['id'] as String, id: linked));
                await reload();
              });
            }
            return DefaultTabController(
              length: 4,
              initialIndex: widget.tab == 'reviews' ? 3 : 0,
              child: Scaffold(
                appBar: AppBar(
                  title: Text(chosen['name'] as String),
                  actions: [
                    const HelpAction('plan'),
                    PopupMenuButton<String>(
                      onSelected: (v) async {
                        if (v == 'new') return _create();
                        if (v == 'edit') {
                          if (await open(context, RecordForm(resource: 'quarters', record: d['quarter'] as Json))) await reload();
                          return;
                        }
                        setState(() => _plan = v);
                      },
                      itemBuilder: (_) => [
                        if (write) const PopupMenuItem(value: 'edit', child: Text('Edit plan')),
                        if (write) const PopupMenuItem(value: 'new', child: Text('New plan')),
                        for (final p in plans) if (p['id'] != chosen['id']) PopupMenuItem(value: p['id'] as String, child: Text(p['name'] as String)),
                      ],
                    ),
                  ],
                  bottom: const TabBar(isScrollable: true, tabs: [Tab(text: 'Weeks'), Tab(text: 'Strategy'), Tab(text: 'Targets'), Tab(text: 'Reviews')]),
                ),
                body: TabBarView(children: [_Weeks(d: d, reload: reload), _Strategy(d: d, reload: reload), _Targets(d: d), _Reviews(d: d, reload: reload)]),
              ),
            );
          },
        );
      },
    );
  }
}

Widget _list(Future<void> Function() reload, List<Widget> children) => RefreshIndicator(onRefresh: reload, child: ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(16), children: children));

class _Weeks extends StatefulWidget {
  const _Weeks({required this.d, required this.reload});
  final Json d;
  final Future<void> Function() reload;
  @override
  State<_Weeks> createState() => _WeeksState();
}

class _WeeksState extends State<_Weeks> {
  late int _week = (widget.d['currentWeek'] as int).clamp(0, 12);
  bool _busy = false;

  Future<void> _layOut() async {
    setState(() => _busy = true);
    final made = await attempt(context, () => SessionScope.read(context).api.post('quarters/${(widget.d['quarter'] as Json)['id']}', {'action': 'lay_out'}));
    if (!mounted) return;
    setState(() => _busy = false);
    if (made is Map) say(context, made['created'] == 0 ? 'Every remaining week already has briefs' : '${made['created']} briefs added');
    await widget.reload();
  }

  @override
  Widget build(BuildContext context) {
    final d = widget.d, quarter = d['quarter'] as Json, id = quarter['id'] as String, stages = d['stages'] as Json, write = SessionScope.of(context).can('write');
    final start = DateTime.parse(quarter['startsAt'] as String), ready = (d['pillars'] as List).isNotEmpty && (d['channels'] as List).isNotEmpty;
    final briefs = (d['briefs'] as List).cast<Json>().where((b) => DateTime.parse(b['plannedFor'] as String).difference(start).inDays ~/ 7 == _week).toList();
    Future<void> show(Widget page) async {
      await open(context, page);
      await widget.reload();
    }

    return _list(widget.reload, [
      StatRow([('Briefs', '${(d['briefs'] as List).length}'), ('Without a draft', '${stages['planned']}'), ('Scheduled', '${stages['scheduled']}'), ('Published', '${stages['published']}')]),
      if (write && !ready) const Panel(children: [Text('Add at least one pillar and one channel under Strategy, then lay out the calendar.')]),
      if (write && ready) ...[BusyButton(label: (d['briefs'] as List).isEmpty ? 'Lay out 13 weeks' : 'Fill empty weeks', busy: _busy, onPressed: _layOut), const SizedBox(height: 16)],
      Row(children: [
        IconButton(tooltip: 'Previous week', icon: const Icon(Icons.chevron_left), onPressed: _week > 0 ? () => setState(() => _week--) : null),
        Expanded(child: Column(children: [Text('Week ${_week + 1} of 13', style: Theme.of(context).textTheme.titleMedium), Muted('From ${dateOnly(start.add(Duration(days: _week * 7)).toIso8601String())}')])),
        IconButton(tooltip: 'Next week', icon: const Icon(Icons.chevron_right), onPressed: _week < 12 ? () => setState(() => _week++) : null),
      ]),
      const SizedBox(height: 8),
      if (briefs.isEmpty) const EmptyNote('Nothing planned for this week'),
      for (final b in briefs)
        Panel(onTap: () => show(BriefScreen(quarterId: id, id: b['id'] as String)), children: [
          Row(children: [Expanded(child: Text(b['title'] as String, style: Theme.of(context).textTheme.titleSmall)), StatusTag(b['stage'] as String)]),
          Muted('${moment(b['plannedFor'] as String)}, ${b['platform']}${b['pillar'] == null ? '' : ', ${(b['pillar'] as Json)['name']}'}'),
        ]),
      if (write) ...[
        OutlinedButton(onPressed: () => show(RecordForm(resource: 'briefs', preset: {'quarterId': id, 'plannedFor': start.add(Duration(days: _week * 7)).toIso8601String()})), child: const Text('Add a brief')),
        if (briefs.isNotEmpty)
          TextButton(
            onPressed: () => show(AssignScreen(role: const {'key': 'content_strategist', 'name': 'Content Strategist'}, capability: const {'key': 'fill_briefs', 'label': 'Write the week\'s briefs', 'description': 'Fills in the empty briefs of one plan week.', 'scope': 'week'}, quarterId: id, week: _week)),
            child: const Text('Ask AI to write these briefs'),
          ),
      ],
    ]);
  }
}

class _Strategy extends StatelessWidget {
  const _Strategy({required this.d, required this.reload});
  final Json d;
  final Future<void> Function() reload;
  @override
  Widget build(BuildContext context) {
    final write = SessionScope.of(context).can('write'), id = (d['quarter'] as Json)['id'] as String, goal = (d['quarter'] as Json)['goal'];
    Widget part(String title, String key, String resource, String Function(Json) name, String Function(Json) note) => Panel(
          title: title,
          trailing: write ? IconButton(tooltip: 'Add to $title', icon: const Icon(Icons.add), onPressed: () async { if (await open(context, RecordForm(resource: resource, preset: {'quarterId': id}))) await reload(); }) : null,
          children: [
            if ((d[key] as List).isEmpty) const Muted('None yet.'),
            for (final r in (d[key] as List).cast<Json>())
              ListTile(contentPadding: EdgeInsets.zero, title: Text(name(r)), subtitle: Text(note(r)), trailing: const Icon(Icons.chevron_right), onTap: () async {
                await open(context, RecordScreen(resource: resource, id: r['id'] as String));
                await reload();
              }),
          ],
        );
    return _list(reload, [
      if (goal != null) Panel(title: 'Goal', children: [Text('$goal')]),
      part('Pillars', 'pillars', 'pillars', (r) => r['name'] as String, (r) => 'Weight ${r['weight']}${r['purpose'] == null ? '' : '. ${r['purpose']}'}'),
      part('Channels', 'channels', 'channels', (r) => r['platform'] as String, (r) => '${r['postsPerWeek']} posts a week${r['objective'] == null ? '' : '. ${r['objective']}'}'),
      if (write)
        OutlinedButton(
          onPressed: () async {
            await open(context, AssignScreen(role: const {'key': 'strategist', 'name': 'Marketing Strategist'}, capability: const {'key': 'build_plan', 'label': 'Set up a 90-day strategy', 'description': 'Proposes pillars, channel roles, audiences and an objective for a plan.', 'scope': 'plan'}, quarterId: id));
            await reload();
          },
          child: const Text('Ask the AI strategist'),
        ),
    ]);
  }
}

class _Targets extends StatelessWidget {
  const _Targets({required this.d});
  final Json d;
  @override
  Widget build(BuildContext context) {
    final currency = SessionScope.of(context).currency, budget = d['budget'] as Json, objectives = (d['objectives'] as List).cast<Json>(), campaigns = (d['campaigns'] as List).cast<Json>();
    return ListView(padding: const EdgeInsets.all(16), children: [
      Panel(title: 'Budget', children: [
        Text('Planned ${money(budget['plannedCents'] as num, currency)}'),
        Text('Given to campaigns ${money(budget['allocatedCents'] as num, currency)}'),
        Text('Spent ${money(budget['spentCents'] as num, currency)}'),
        const SizedBox(height: 8),
        const Muted('GrowAI records spending. It does not spend money.'),
      ]),
      Panel(title: 'Objectives', children: [
        if (objectives.isEmpty) const Muted('No objective falls in these 13 weeks.'),
        for (final o in objectives) ListTile(contentPadding: EdgeInsets.zero, title: Text(o['title'] as String), subtitle: Text((o['progress'] as Json)['value'] == null ? 'No data yet' : '${number((o['progress'] as Json)['value'] as num)} of ${number(o['target'] as num)}, ${(o['progress'] as Json)['percent']}%'), onTap: () => open(context, RecordScreen(resource: 'objectives', id: o['id'] as String))),
      ]),
      Panel(title: 'Campaigns', children: [
        if (campaigns.isEmpty) const Muted('No campaign falls in these 13 weeks.'),
        for (final c in campaigns) ListTile(contentPadding: EdgeInsets.zero, title: Text(c['name'] as String), subtitle: Text('${money(c['spentCents'] as num, currency)} of ${money(c['budgetCents'] as num, currency)} spent'), trailing: StatusTag(c['status'] as String), onTap: () => open(context, RecordScreen(resource: 'campaigns', id: c['id'] as String))),
      ]),
    ]);
  }
}

class _Reviews extends StatelessWidget {
  const _Reviews({required this.d, required this.reload});
  final Json d;
  final Future<void> Function() reload;
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), write = session.can('write'), id = (d['quarter'] as Json)['id'], week = d['currentWeek'] as int, reviews = (d['reviews'] as List).cast<Json>();
    Future<void> note(Json r, String field, String title) async {
      final text = await askText(context, title, hint: r[field] as String?);
      if (text == null || !context.mounted) return;
      if (await attempt(context, () => session.api.post('quarters/$id', {'action': 'note', 'reviewId': r['id'], 'learned': r['learned'] ?? '', 'change': r['change'] ?? '', field: text})) != null) await reload();
    }

    return _list(reload, [
      if (week < 0) const EmptyNote('No results yet', body: 'Reviews begin with the first week of the plan.'),
      if (week >= 0 && write)
        OutlinedButton(
          onPressed: () async {
            if (await attempt(context, () => session.api.post('quarters/$id', {'action': 'review', 'kind': 'weekly', 'index': week.clamp(0, 12)}), done: 'Measured') != null) await reload();
          },
          child: Text('Measure week ${week.clamp(0, 12) + 1}'),
        ),
      const SizedBox(height: 12),
      if (week >= 0 && reviews.isEmpty) const EmptyNote('No reviews yet', body: 'A review is filed by itself when a week or month ends.'),
      for (final r in reviews)
        Panel(title: '${humanize(r['kind'] as String)} review from ${dateOnly(r['periodStart'] as String)}', children: [
          Text('Briefs published: ${(r['data'] as Json)['published']} of ${(r['data'] as Json)['planned']}'),
          Text('Engagements: ${number((r['data'] as Json)['engagements'] as num?)}'),
          Text('New contacts: ${number((r['data'] as Json)['newContacts'] as num)}'),
          Text('Revenue: ${money((r['data'] as Json)['revenueCents'] as num, (r['data'] as Json)['currency'] as String)}'),
          const SizedBox(height: 8),
          Muted('Learned: ${r['learned'] ?? 'not written yet'}'),
          Muted('Will change: ${r['change'] ?? 'not written yet'}'),
          if (write) Wrap(spacing: 8, children: [TextButton(onPressed: () => note(r, 'learned', 'What we learned'), child: const Text('What we learned')), TextButton(onPressed: () => note(r, 'change', 'What we will change'), child: const Text('What we will change'))]),
        ]),
    ]);
  }
}

class BriefScreen extends StatelessWidget {
  const BriefScreen({super.key, required this.quarterId, required this.id});
  final String quarterId, id;
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), write = session.can('write');
    return LoadedPage(
      title: 'Content brief',
      path: 'r/briefs/$id',
      children: (context, data, reload) {
        final b = (data as Json)['record'] as Json, post = b['post'] as Json?, item = b['contentItemId'] as String?;
        Future<void> act(Json body, String done) async {
          if (await attempt(context, () => session.api.post('briefs/$id', body), done: done) != null) await reload();
        }

        Future<void> schedule() async {
          final planned = DateTime.parse(b['plannedFor'] as String).toLocal(), now = DateTime.now(), first = planned.isAfter(now) ? planned : now.add(const Duration(hours: 1));
          final date = await showDatePicker(context: context, initialDate: first, firstDate: now, lastDate: now.add(const Duration(days: 365)));
          if (date == null || !context.mounted) return;
          final time = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(first));
          if (time == null || !context.mounted) return;
          await act({'action': 'schedule', 'scheduledAt': DateTime(date.year, date.month, date.day, time.hour, time.minute).toUtc().toIso8601String()}, 'Added to the calendar');
        }

        Future<void> adapt() async {
          final platforms = (session.schema['platforms'] as List).cast<String>().where((p) => p != b['platform']).toList();
          final chosen = await showDialog<String>(context: context, builder: (context) => SimpleDialog(title: const Text('Make a brief for'), children: [for (final p in platforms) SimpleDialogOption(onPressed: () => Navigator.pop(context, p), child: Text(p))]));
          if (chosen != null && context.mounted) await act({'action': 'adapt', 'platforms': [chosen]}, 'Brief added for $chosen');
        }

        return [
          Row(children: [Expanded(child: Text(b['title'] as String, style: Theme.of(context).textTheme.headlineSmall)), StatusTag(b['stage'] as String)]),
          Muted('${b['platform']}, ${moment(b['plannedFor'] as String)}'),
          const SizedBox(height: 12),
          if (write)
            Wrap(spacing: 8, runSpacing: 4, children: [
              if (item == null) FilledButton(onPressed: () => act({'action': 'draft'}, 'Draft created'), child: const Text('Create the draft')),
              if (item != null) FilledButton(onPressed: () async { await open(context, RecordScreen(resource: 'content', id: item)); await reload(); }, child: const Text('Open the draft')),
              if (item != null && (post == null || post['status'] == 'failed')) OutlinedButton(onPressed: schedule, child: const Text('Schedule')),
              OutlinedButton(onPressed: () async { if (await open(context, RecordForm(resource: 'briefs', record: b))) await reload(); }, child: const Text('Edit')),
              OutlinedButton(onPressed: adapt, child: const Text('Adapt')),
              TextButton(
                onPressed: () async {
                  if (!await confirm(context, 'Delete this brief?', 'A draft or post made from it stays.', 'Delete') || !context.mounted) return;
                  if (await attempt(context, () => session.api.send('DELETE', 'r/briefs/$id')) != null && context.mounted) Navigator.pop(context);
                },
                child: const Text('Delete'),
              ),
            ]),
          const SizedBox(height: 12),
          if (post != null) Panel(title: 'Post', trailing: StatusTag(post['status'] as String), onTap: () async { await open(context, PostScreen(id: post['id'] as String)); await reload(); }, children: [Text(post['publishedAt'] != null ? 'Published ${ago(post['publishedAt'] as String)}' : moment(post['scheduledAt'] as String))]),
          Panel(children: [
            for (final (label, key) in const [('Format', 'format'), ('Brief', 'brief'), ('Caption', 'caption'), ('Creative direction', 'creativeDirection'), ('Hashtags', 'hashtags'), ('Call to action', 'callToAction')])
              Padding(padding: const EdgeInsets.only(bottom: 12), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(label, style: Theme.of(context).textTheme.labelMedium), SelectableText(b[key] as String? ?? 'Not set')])),
          ]),
        ];
      },
    );
  }
}
