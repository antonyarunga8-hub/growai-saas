import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../api.dart';
import '../format.dart';
import '../forms.dart';
import '../session.dart';
import '../widgets.dart';
import 'records.dart';
import 'shell.dart';

class AnalyticsScreen extends StatefulWidget {
  const AnalyticsScreen({super.key});
  @override
  State<AnalyticsScreen> createState() => _AnalyticsScreenState();
}

class _AnalyticsScreenState extends State<AnalyticsScreen> {
  String _days = '30';
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    return LoadedPage(
      title: 'Analytics',
      help: 'analytics',
      path: 'analytics?days=$_days',
      fab: session.can('write') ? (context, reload) => FloatingActionButton.extended(onPressed: () async { if (await open(context, const AddNumbersScreen())) await reload(); }, icon: const Icon(Icons.add), label: const Text('Add numbers')) : null,
      children: (context, data, _) {
        final o = data as Json, funnel = o['funnel'] as Json, content = o['content'] as Json, platforms = (o['platforms'] as List).cast<Json>();
        return [
          Choice(label: 'Period', value: _days, options: const {'7': 'Last 7 days', '30': 'Last 30 days', '90': 'Last 90 days', '365': 'Last year'}, onChanged: (v) => setState(() => _days = v)),
          const SizedBox(height: 12),
          StatRow([
            ('Posts published', number((o['publishing'] as Json)['published'] as num)),
            ('Page views', number(funnel['views'] as num)),
            ('Leads', number(funnel['leads'] as num)),
            ('Revenue', money((o['revenue'] as Json)['cents'] as num, session.currency)),
          ]),
          if (platforms.isEmpty) const EmptyNote('No audience figures yet', body: 'Connect an account on the web, or add the numbers each platform shows you.'),
          for (final p in platforms) _platform(p),
          for (final (title, key) in const [('Average engagements by posting time', 'byTime'), ('By format', 'byFormat'), ('By platform', 'byPlatform')])
            if ((content[key] as List).isNotEmpty) Panel(title: title, children: [for (final r in (content[key] as List).cast<Json>().take(6)) Padding(padding: const EdgeInsets.symmetric(vertical: 4), child: Row(children: [Expanded(child: Text('${r['label']} (${r['posts']} posts)')), Text(number(r['avgEngagements'] as num))]))]),
          if ((content['top'] as List).isNotEmpty) Panel(title: 'Best posts', children: [for (final t in (content['top'] as List).cast<Json>().take(5)) ListTile(contentPadding: EdgeInsets.zero, title: Text(t['title'] as String, maxLines: 2, overflow: TextOverflow.ellipsis), subtitle: Text(t['platform'] as String), trailing: Text(number(t['engagements'] as num)))]),
          const Muted('Counted from your own activity and connected accounts. Missing figures are shown as missing.'),
        ];
      },
    );
  }

  Widget _platform(Json p) {
    final followers = [for (final r in p['series'] as List) (r as Json)['followers'] as num?].whereType<num>().toList();
    final forecast = p['forecast'] as Json?;
    return Panel(title: p['platform'] as String, children: [
      Muted((p['sources'] as List).contains('api') ? 'From the connected account' : 'Figures entered by hand'),
      const SizedBox(height: 8),
      if (followers.length > 1) TrendLine(values: followers, label: 'Followers'),
      const SizedBox(height: 8),
      Text('Followers ${number(p['followers'] as num?)}, change ${number(p['followersGained'] as num?)}'),
      Text('Reach ${number(p['reach'] as num?)}, engagements ${number(p['engagements'] as num?)}${p['engagementRate'] == null ? '' : ', rate ${p['engagementRate']}%'}'),
      if (forecast != null) Padding(padding: const EdgeInsets.only(top: 8), child: Muted('Estimate: ${number(forecast['low'] as num?)} to ${number(forecast['high'] as num?)} followers in 30 days if the current trend holds.')),
    ]);
  }
}

class AddNumbersScreen extends StatefulWidget {
  const AddNumbersScreen({super.key});
  @override
  State<AddNumbersScreen> createState() => _AddNumbersScreenState();
}

class _AddNumbersScreenState extends State<AddNumbersScreen> {
  static const _names = {'followers': 'Followers', 'reach': 'Reach', 'impressions': 'Impressions', 'engagements': 'Engagements', 'profileVisits': 'Profile visits', 'watchMinutes': 'Watch minutes'};
  final _text = {for (final n in _names.keys) n: TextEditingController()};
  String _platform = 'Instagram';
  DateTime _day = DateTime.now();
  bool _busy = false;
  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    final values = {for (final e in _text.entries) if (int.tryParse(e.value.text.trim()) != null) e.key: int.parse(e.value.text.trim())};
    if (values.isEmpty) return say(context, 'Enter at least one figure');
    setState(() => _busy = true);
    final api = SessionScope.read(context).api;
    final result = await attempt(context, () => api.post('analytics', {'source': 'manual', 'rows': [{'platform': _platform, 'date': '${_day.year}-${two(_day.month)}-${two(_day.day)}', ...values}]}));
    if (!mounted) return;
    setState(() => _busy = false);
    if (result is! Map) return;
    if (result['saved'] == 0) return say(context, 'That day already has figures from the connected account, so nothing was changed.');
    Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Add numbers')),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          const Muted('Copy the figures your platform shows for the day. Leave out what you do not know.'),
          const SizedBox(height: 16),
          Choice(label: 'Platform', value: _platform, options: {for (final p in SessionScope.of(context).schema['platforms'] as List) '$p': '$p'}, onChanged: (v) => setState(() => _platform = v)),
          const SizedBox(height: 8),
          ListTile(
            contentPadding: EdgeInsets.zero,
            title: Text('${dayLabel(_day)} ${_day.year}'),
            trailing: const Icon(Icons.calendar_today, size: 18),
            onTap: () async {
              final d = await showDatePicker(context: context, initialDate: _day, firstDate: DateTime(2015), lastDate: DateTime.now());
              if (d != null) setState(() => _day = d);
            },
          ),
          for (final e in _names.entries) Padding(padding: const EdgeInsets.only(bottom: 16), child: TextField(controller: _text[e.key], keyboardType: TextInputType.number, decoration: InputDecoration(labelText: e.value))),
          BusyButton(label: 'Save', busy: _busy, onPressed: _save),
        ]),
      );
}

class DirectorScreen extends StatefulWidget {
  const DirectorScreen({super.key});
  @override
  State<DirectorScreen> createState() => _DirectorScreenState();
}

class _DirectorScreenState extends State<DirectorScreen> {
  bool _busy = false;
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    return LoadedPage(
      title: 'Marketing director',
      path: 'director',
      children: (context, data, reload) {
        final items = ((data as Json)['items'] as List).cast<Json>(), latest = items.firstOrNull, plan = latest?['plan'] as Json?;
        Future<void> create(String period) async {
          setState(() => _busy = true);
          if (!await allowAi(context) || !context.mounted) return;
          final ok = await attempt(context, () => session.api.post('director', {'period': period}, const Duration(seconds: 120)));
          if (mounted) setState(() => _busy = false);
          if (ok != null) await reload();
        }

        Widget pair(String title, String body) => Padding(padding: const EdgeInsets.only(bottom: 12), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title, style: Theme.of(context).textTheme.titleSmall), Text(body)]));
        List<Json> rows(String key) => (plan![key] as List).cast<Json>();
        return [
          const Muted('A plan built from your own results, with the reason behind each step.'),
          const SizedBox(height: 12),
          if (!session.aiReady) const Panel(children: [Text('AI is switched off on this server, so new plans cannot be made.')]),
          if (session.aiReady && session.can('write')) ...[
            BusyButton(label: 'Plan the week', busy: _busy, onPressed: () => create('weekly')),
            TextButton(onPressed: _busy ? null : () => create('monthly'), child: const Text('Plan the month')),
          ],
          if (plan == null) const EmptyNote('No plan yet'),
          if (plan != null) ...[
            Panel(title: plan['focus'] as String, children: [Text(plan['summary'] as String), const SizedBox(height: 8), Muted('${humanize(latest!['period'] as String)} plan, ${ago(latest['createdAt'] as String)}')]),
            Panel(title: 'Actions', children: [
              for (final a in rows('actions')) pair('${a['title']} (${a['day']})', '${a['reasoning']}\nJudge it by: ${a['measureBy']}'),
              if (session.can('write')) OutlinedButton(onPressed: () => attempt(context, () => session.api.send('PUT', 'director', body: {'planId': latest['id']}), done: 'Added to tasks'), child: const Text('Add all to tasks')),
            ]),
            Panel(title: 'What the numbers say', children: [for (final i in rows('insights')) pair(i['finding'] as String, '${humanize(i['basis'] as String)}: ${i['evidence']}')]),
            Panel(title: 'Where to post', children: [for (final d in rows('contentDistribution')) pair('${d['platform']}, ${d['postsPerWeek']} a week', '${d['formats']}\n${d['reasoning']}')]),
            Panel(title: 'What is missing', children: [for (final g in rows('contentGaps')) pair(g['gap'] as String, g['reasoning'] as String)]),
            Panel(title: 'Who to speak to', children: [for (final a in rows('audienceSegments')) pair(a['segment'] as String, '${a['need']}\n${a['message']}')]),
            Panel(title: 'Campaign idea', children: [pair((plan['campaign'] as Json)['name'] as String, '${(plan['campaign'] as Json)['objective']}\nMeasure: ${(plan['campaign'] as Json)['kpi']}, target ${(plan['campaign'] as Json)['target']}')]),
            if (rows('correctiveActions').isNotEmpty) Panel(title: 'Fix first', children: [for (final c in rows('correctiveActions')) pair(c['problem'] as String, c['action'] as String)]),
          ],
        ];
      },
    );
  }
}

class CompetitorsScreen extends StatelessWidget {
  const CompetitorsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), write = session.can('write');
    return LoadedPage(
      title: 'Competitors',
      path: 'competitors',
      fab: write ? (context, reload) => FloatingActionButton(tooltip: 'Add competitor', onPressed: () async { if (await open(context, const RecordForm(resource: 'competitors'))) await reload(); }, child: const Icon(Icons.add)) : null,
      children: (context, data, reload) {
        final o = data as Json, items = (o['competitors'] as List).cast<Json>(), gaps = (o['gaps'] as List).cast<Json>();
        return [
          if (items.isEmpty) const EmptyNote('Nobody tracked yet', body: 'Add public accounts you want to learn from. Only public figures are used.'),
          for (final c in items)
            Panel(
              title: c['name'] as String,
              onTap: () async {
                await open(context, RecordScreen(resource: 'competitors', id: c['id'] as String));
                await reload();
              },
              children: [
                Muted('${c['platform']}, ${c['handle']}'),
                Text('Followers ${number((c['latest'] as Json?)?['followers'] as num?)}, change ${number(c['change'] as num?)}'),
                if (write)
                  Align(
                    alignment: Alignment.centerLeft,
                    child: c['platform'] == 'YouTube' && o['autoSync'] == true
                        ? TextButton(onPressed: () => attempt(context, () => session.api.post('competitors', {'action': 'sync', 'id': c['id']}), done: 'Checking public figures. Pull down to refresh shortly.'), child: const Text('Check now'))
                        : TextButton(
                            onPressed: () async {
                              final text = await askText(context, 'Followers today', lines: 1);
                              final n = int.tryParse((text ?? '').replaceAll(',', ''));
                              if (text == null || !context.mounted) return;
                              if (n == null) return say(context, 'Enter a whole number');
                              if (await attempt(context, () => session.api.post('competitors', {'action': 'record', 'id': c['id'], 'followers': n})) != null) await reload();
                            },
                            child: const Text('Record followers'),
                          ),
                  ),
              ],
            ),
          if (gaps.isNotEmpty) Panel(title: 'Topics they cover and you do not', children: [for (final g in gaps) ListTile(contentPadding: EdgeInsets.zero, title: Text(g['topic'] as String), subtitle: Text('${g['titles']} titles, ${number(g['avgViews'] as num)} views on average'))]),
        ];
      },
    );
  }
}

class ReportsScreen extends StatelessWidget {
  const ReportsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    return LoadedPage(
      title: 'Reports',
      path: 'reports',
      children: (context, data, reload) {
        final o = data as Json, items = (o['items'] as List).cast<Json>();
        return [
          if (session.can('write'))
            Panel(title: 'New report', children: [
              Wrap(spacing: 8, children: [
                // Campaign and agency reports need choices that the web app offers.
                for (final t in (o['types'] as List).cast<String>().where((t) => t != 'campaign' && t != 'agency'))
                  ActionChip(label: Text(humanize(t)), onPressed: () async { if (await attempt(context, () => session.api.post('reports', {'type': t}, const Duration(seconds: 60)), done: 'Report ready') != null) await reload(); }),
              ]),
            ]),
          if (items.isEmpty) const EmptyNote('No reports yet'),
          for (final r in items) Panel(onTap: () async { await open(context, ReportScreen(id: r['id'] as String)); await reload(); }, children: [Text(r['title'] as String), Muted(ago(r['createdAt'] as String))]),
        ];
      },
    );
  }
}

class ReportScreen extends StatelessWidget {
  const ReportScreen({super.key, required this.id});
  final String id;
  @override
  Widget build(BuildContext context) => LoadedPage(
        title: 'Report',
        path: 'reports/$id',
        children: (context, data, _) {
          final r = data as Json, d = r['data'] as Json, currency = d['currency'] as String;
          String show(Json m) => m['value'] == null ? '—' : switch (m['unit']) { 'money' => money(m['value'] as num, currency), 'percent' => '${m['value']}%', _ => number(m['value'] as num) };
          return [
            Text(r['title'] as String, style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 12),
            StatRow([for (final m in (d['metrics'] as List).cast<Json>()) (m['label'] as String, show(m))]),
            for (final t in (d['tables'] as List).cast<Json>())
              Panel(title: t['title'] as String, children: [
                if ((t['rows'] as List).isEmpty) const Muted('Nothing recorded in this period.'),
                if ((t['rows'] as List).isNotEmpty)
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: DataTable(columnSpacing: 24, columns: [for (final c in t['columns'] as List) DataColumn(label: Text('$c'))], rows: [for (final row in t['rows'] as List) DataRow(cells: [for (final cell in row as List) DataCell(ConstrainedBox(constraints: const BoxConstraints(maxWidth: 220), child: Text(cell == null ? '—' : cell is num ? number(cell) : '$cell', overflow: TextOverflow.ellipsis)))])]),
                  ),
              ]),
            if ((d['recommendations'] as List).isNotEmpty) Panel(title: 'What to do next', children: [for (final n in (d['recommendations'] as List).cast<Json>()) ListTile(contentPadding: EdgeInsets.zero, title: Text(n['title'] as String), subtitle: Text(n['because'] as String))]),
            if (SessionScope.read(context).can('write'))
              TextButton(
                onPressed: () async {
                  if (!await confirm(context, 'Delete this report?', 'This cannot be undone.', 'Delete') || !context.mounted) return;
                  if (await attempt(context, () => SessionScope.read(context).api.send('DELETE', 'reports/$id')) != null && context.mounted) Navigator.pop(context);
                },
                child: const Text('Delete report'),
              ),
          ];
        },
      );
}

class MediaScreen extends StatefulWidget {
  const MediaScreen({super.key});
  @override
  State<MediaScreen> createState() => _MediaScreenState();
}

class _MediaScreenState extends State<MediaScreen> {
  bool _busy = false;

  Future<void> _upload(Future<void> Function() reload) async {
    final api = SessionScope.read(context).api;
    final file = await ImagePicker().pickImage(source: ImageSource.gallery);
    if (file == null || !mounted) return;
    setState(() => _busy = true);
    final ok = await attempt(context, () async => api.uploadMedia(await file.readAsBytes(), file.name), done: 'Uploaded');
    if (mounted) setState(() => _busy = false);
    if (ok != null) await reload();
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), write = session.can('write');
    return LoadedPage(
      title: 'Media',
      help: 'cms',
      path: 'media?limit=60',
      fab: write ? (context, reload) => FloatingActionButton.extended(onPressed: _busy ? null : () => _upload(reload), icon: const Icon(Icons.upload), label: Text(_busy ? 'Uploading…' : 'Upload image')) : null,
      children: (context, data, reload) {
        final o = data as Json, items = (o['items'] as List).cast<Json>();
        return [
          Muted('${((o['usedBytes'] as num) / 1048576).toStringAsFixed(1)} of ${((o['limitBytes'] as num) / 1048576).round()} MB used'),
          const SizedBox(height: 12),
          if (items.isEmpty) const EmptyNote('No files yet'),
          for (final a in items)
            Panel(children: [
              if (a['kind'] == 'image')
                ClipRRect(borderRadius: BorderRadius.circular(8), child: Image.network('${session.api.uri('media/${a['id']}')}', headers: session.api.headers, height: 180, fit: BoxFit.cover, cacheHeight: 540, semanticLabel: a['altText'] as String? ?? a['name'] as String, errorBuilder: (_, __, ___) => const SizedBox(height: 60, child: Center(child: Text('Preview unavailable'))))),
              const SizedBox(height: 8),
              Text(a['name'] as String),
              Muted('${humanize(a['license'] as String)}${a['altText'] == null ? ', no alt text' : ''}'),
              if (write)
                Wrap(spacing: 8, children: [
                  TextButton(
                    onPressed: () async {
                      final text = await askText(context, 'Describe the image', hint: a['altText'] as String?);
                      if (text == null || text.isEmpty || !context.mounted) return;
                      if (await attempt(context, () => session.api.send('PATCH', 'media/${a['id']}', body: {'altText': text})) != null) await reload();
                    },
                    child: const Text('Alt text'),
                  ),
                  TextButton(
                    onPressed: () async {
                      if (!await confirm(context, 'Delete ${a['name']}?', 'Posts that use its public link will lose the image.', 'Delete') || !context.mounted) return;
                      if (await attempt(context, () => session.api.send('DELETE', 'media/${a['id']}')) != null) await reload();
                    },
                    child: const Text('Delete'),
                  ),
                ]),
            ]),
        ];
      },
    );
  }
}

class SocialScreen extends StatelessWidget {
  const SocialScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    return LoadedPage(
      title: 'Social accounts',
      help: 'accounts',
      path: 'social',
      children: (context, data, reload) {
        final o = data as Json, accounts = (o['accounts'] as List).cast<Json>().where((a) => a['status'] != 'revoked').toList();
        return [
          if (accounts.isEmpty) const EmptyNote('No accounts connected'),
          for (final a in accounts)
            Panel(title: '${a['platform']}, ${a['handle']}', trailing: StatusTag(a['status'] as String), children: [
              if (a['lastError'] != null) Text(a['lastError'] as String),
              Wrap(spacing: 8, children: [
                if (session.can('write') && a['status'] == 'connected') TextButton(onPressed: () => attempt(context, () => session.api.post('social/${a['id']}'), done: 'Syncing in the background'), child: const Text('Sync now')),
                if (session.can('manage'))
                  TextButton(
                    onPressed: () async {
                      if (!await confirm(context, 'Disconnect ${a['handle']}?', 'Upcoming automatic posts become reminders. Your history stays.', 'Disconnect') || !context.mounted) return;
                      if (await attempt(context, () => session.api.send('DELETE', 'social/${a['id']}')) != null) await reload();
                    },
                    child: const Text('Disconnect'),
                  ),
              ]),
            ]),
          if (session.can('manage')) Panel(title: 'Connect an account', children: [const Text('Connecting uses each platform\'s own sign-in and finishes in your browser, where you need to be signed in to GrowAI.'), const SizedBox(height: 8), OutlinedButton(onPressed: () => openWeb(context, '/dashboard/social'), child: const Text('Open in browser'))]),
          Panel(title: 'What works where', children: [
            for (final p in (o['platforms'] as List).cast<Json>())
              ListTile(contentPadding: EdgeInsets.zero, title: Text(p['platform'] as String), subtitle: Text('${p['requirement']}${p['configured'] == true ? '' : '\nNot set up on this server.'}')),
          ]),
        ];
      },
    );
  }
}

class AutomationsScreen extends StatelessWidget {
  const AutomationsScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), manage = session.can('manage');
    return LoadedPage(
      title: 'Automations',
      help: 'automation',
      path: 'workflows',
      children: (context, data, reload) {
        final o = data as Json, items = (o['items'] as List).cast<Json>(), runs = (o['runs'] as List).cast<Json>(), triggers = o['triggers'] as Json;
        final names = {for (final w in items) w['name']};
        Future<void> run(Future<dynamic> Function() work) async {
          if (await attempt(context, work) != null) await reload();
        }

        return [
          if (items.isEmpty) const EmptyNote('No automations yet'),
          for (final w in items)
            Panel(children: [
              SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(w['name'] as String), subtitle: Text((triggers[w['trigger']] as Json)['label'] as String), value: w['enabled'] == true, onChanged: manage ? (v) => run(() => session.api.send('PATCH', 'workflows/${w['id']}', body: {'enabled': v})) : null),
              if (manage)
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton(
                    onPressed: () async {
                      if (await confirm(context, 'Delete this automation?', 'Its run history is deleted too.', 'Delete')) await run(() => session.api.send('DELETE', 'workflows/${w['id']}'));
                    },
                    child: const Text('Delete'),
                  ),
                ),
            ]),
          if (manage)
            Panel(title: 'Ready-made', children: [
              for (final r in (o['recipes'] as List).cast<Json>().where((r) => !names.contains(r['name']))) ListTile(contentPadding: EdgeInsets.zero, title: Text(r['name'] as String), subtitle: Text((triggers[r['trigger']] as Json)['label'] as String), trailing: TextButton(onPressed: () => run(() => session.api.post('workflows', r)), child: const Text('Turn on'))),
              TextButton(onPressed: () => openWeb(context, '/dashboard/automations'), child: const Text('Build your own on the web')),
            ]),
          Panel(title: 'Recent runs', children: [
            if (runs.isEmpty) const Muted('Runs are listed here with their result and any error.'),
            for (final r in runs.take(20))
              ListTile(
                contentPadding: EdgeInsets.zero,
                title: Text((r['workflow'] as Json)['name'] as String),
                subtitle: Text([ago(r['createdAt'] as String), r['error']].whereType<String>().join('\n')),
                trailing: r['status'] == 'awaiting_approval' && session.can('approve')
                    ? Row(mainAxisSize: MainAxisSize.min, children: [
                        IconButton(tooltip: 'Reject', icon: const Icon(Icons.close), onPressed: () => run(() => session.api.post('workflow-runs/${r['id']}', {'action': 'reject'}))),
                        IconButton(tooltip: 'Approve', icon: const Icon(Icons.check), onPressed: () => run(() => session.api.post('workflow-runs/${r['id']}', {'action': 'approve'}))),
                      ])
                    : StatusTag(r['status'] as String),
              ),
          ]),
        ];
      },
    );
  }
}

class BioScreen extends StatelessWidget {
  const BioScreen({super.key});
  @override
  Widget build(BuildContext context) => Loader(
        path: 'bio',
        frame: (body) => Scaffold(appBar: AppBar(title: const Text('Bio page')), body: body),
        builder: (context, data, reload) => _BioEditor(key: ValueKey(((data as Json)['page'] as Json?)?['updatedAt']), data: data, reload: reload),
      );
}

class _BioLink {
  _BioLink([Json? l]) : id = l?['id'] as String?, emoji = l?['emoji'] as String?, title = TextEditingController(text: l?['title'] as String?), url = TextEditingController(text: l?['url'] as String?);
  final String? id, emoji;
  final TextEditingController title, url;
}

class _BioEditor extends StatefulWidget {
  const _BioEditor({super.key, required this.data, required this.reload});
  final Json data;
  final Future<void> Function() reload;
  @override
  State<_BioEditor> createState() => _BioEditorState();
}

class _BioEditorState extends State<_BioEditor> {
  late final Json? _page = widget.data['page'] as Json?;
  late final _username = TextEditingController(text: _page?['username'] as String?), _name = TextEditingController(text: _page?['name'] as String?), _bio = TextEditingController(text: _page?['bio'] as String?);
  late final List<_BioLink> _links = [for (final l in (_page?['links'] as List? ?? const []).cast<Json>()) _BioLink(l)];
  late String _theme = _page?['theme'] as String? ?? 'midnight';
  late bool _published = _page?['published'] as bool? ?? true, _leads = _page?['leadCapture'] as bool? ?? false, _products = _page?['showProducts'] as bool? ?? true;
  bool _busy = false;

  @override
  void dispose() {
    for (final c in [_username, _name, _bio, for (final l in _links) ...[l.title, l.url]]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    final api = SessionScope.read(context).api, page = _page;
    final ok = await attempt(context, () => api.send('PUT', 'bio', body: {
          'username': _username.text.trim(), 'name': _name.text.trim(), 'bio': _bio.text.trim(), 'theme': _theme, 'published': _published, 'leadCapture': _leads, 'showProducts': _products,
          // Not editable here, so what the web app saved is sent back unchanged.
          if (page != null) ...{'accent': page['accent'], 'avatar': page['avatar'], 'leadPrompt': page['leadPrompt']},
          'links': [for (final l in _links) {if (l.id != null) 'id': l.id, 'title': l.title.text.trim(), 'url': l.url.text.trim(), 'emoji': l.emoji}],
        }), done: 'Saved');
    if (mounted) setState(() => _busy = false);
    if (ok != null) await widget.reload();
  }

  @override
  Widget build(BuildContext context) {
    final clicks = widget.data['clicks'] as Json, recent = widget.data['last30Days'] as Json, page = _page;
    const gap = SizedBox(height: 16);
    return Scaffold(
      appBar: AppBar(title: const Text('Bio page'), actions: [if (page != null) IconButton(tooltip: 'View page', icon: const Icon(Icons.open_in_new), onPressed: () => openWeb(context, '/u/${page['username']}'))]),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        if (page != null) Muted('Last 30 days: ${recent['view'] ?? 0} views, ${recent['click'] ?? 0} clicks, ${recent['lead'] ?? 0} leads'),
        gap,
        TextField(controller: _username, autocorrect: false, decoration: const InputDecoration(labelText: 'Address *', prefixText: '/u/', helperText: 'Lowercase letters, numbers, - and _')),
        gap,
        TextField(controller: _name, decoration: const InputDecoration(labelText: 'Name')),
        gap,
        TextField(controller: _bio, minLines: 3, maxLines: 6, maxLength: 300, decoration: const InputDecoration(labelText: 'About')),
        Choice(label: 'Theme', value: _theme, options: const {'midnight': 'Midnight', 'paper': 'Paper', 'forest': 'Forest', 'blush': 'Blush'}, onChanged: (v) => setState(() => _theme = v)),
        SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Published'), value: _published, onChanged: (v) => setState(() => _published = v)),
        SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Collect leads'), value: _leads, onChanged: (v) => setState(() => _leads = v)),
        SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Show products'), value: _products, onChanged: (v) => setState(() => _products = v)),
        gap,
        Text('Links', style: Theme.of(context).textTheme.titleMedium),
        gap,
        for (final (i, l) in _links.indexed)
          Panel(children: [
            TextField(controller: l.title, decoration: const InputDecoration(labelText: 'Title')),
            const SizedBox(height: 12),
            TextField(controller: l.url, keyboardType: TextInputType.url, autocorrect: false, decoration: const InputDecoration(labelText: 'Link', hintText: 'https://')),
            Row(children: [
              Expanded(child: Muted(l.id == null ? '' : '${clicks[l.id] ?? 0} clicks')),
              IconButton(tooltip: 'Move up', icon: const Icon(Icons.arrow_upward), onPressed: i == 0 ? null : () => setState(() => _links.insert(i - 1, _links.removeAt(i)))),
              IconButton(tooltip: 'Remove link', icon: const Icon(Icons.delete_outline), onPressed: () => setState(() => _links.removeAt(i))),
            ]),
          ]),
        OutlinedButton(onPressed: () => setState(() => _links.add(_BioLink())), child: const Text('Add link')),
        gap,
        BusyButton(label: 'Save', busy: _busy, onPressed: SessionScope.of(context).can('write') ? _save : null),
      ]),
    );
  }
}

class AcademyScreen extends StatelessWidget {
  const AcademyScreen({super.key});
  @override
  Widget build(BuildContext context) => LoadedPage(
        title: 'Academy',
        path: 'academy',
        children: (context, data, reload) {
          final o = data as Json, done = {for (final p in (o['progress'] as List).cast<Json>()) p['lessonId']: p};
          return [
            for (final c in (o['courses'] as List).cast<Json>())
              Panel(title: c['title'] as String, children: [
                Muted(c['summary'] as String),
                for (final l in (c['lessons'] as List).cast<Json>())
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(done.containsKey(l['id']) ? Icons.check_circle : Icons.circle_outlined, semanticLabel: done.containsKey(l['id']) ? 'Finished' : 'Not finished'),
                    title: Text(l['title'] as String),
                    subtitle: Text('${l['minutes']} min${o['recommended'] == l['id'] ? ', suggested next' : ''}'),
                    onTap: () async {
                      if (await open(context, _LessonScreen(lesson: l, saved: done[l['id']]?['assignment'] as String?))) await reload();
                    },
                  ),
              ]),
          ];
        },
      );
}

class _LessonScreen extends StatefulWidget {
  const _LessonScreen({required this.lesson, this.saved});
  final Json lesson;
  final String? saved;
  @override
  State<_LessonScreen> createState() => _LessonScreenState();
}

class _LessonScreenState extends State<_LessonScreen> {
  late final _notes = TextEditingController(text: widget.saved);
  @override
  void dispose() {
    _notes.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = widget.lesson, tool = l['tool'] as Json?;
    return Scaffold(
      appBar: AppBar(title: const Text('Lesson')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text(l['title'] as String, style: Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height: 16),
        for (final p in l['body'] as List) Padding(padding: const EdgeInsets.only(bottom: 16), child: Text('$p', style: Theme.of(context).textTheme.bodyLarge)),
        Panel(title: 'Try it', children: [
          Text(l['assignment'] as String),
          const SizedBox(height: 12),
          TextField(controller: _notes, minLines: 4, maxLines: 10, decoration: const InputDecoration(labelText: 'Your notes', alignLabelWithHint: true)),
          if (tool != null) TextButton(onPressed: () => openHref(context, tool['href'] as String), child: Text(tool['label'] as String)),
        ]),
        FilledButton(
          onPressed: () async {
            final ok = await attempt(context, () => SessionScope.read(context).api.post('academy', {'lessonId': l['id'], if (_notes.text.trim().isNotEmpty) 'assignment': _notes.text.trim()}));
            if (ok != null && context.mounted) Navigator.pop(context, true);
          },
          child: Text(widget.saved == null ? 'Mark as finished' : 'Save'),
        ),
      ]),
    );
  }
}
