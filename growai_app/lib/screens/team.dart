import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../session.dart';
import '../widgets.dart';
import 'shell.dart';

const _running = {'queued', 'working', 'applying'};

/// Reloads every few seconds while [active], for work that finishes on the server.
class Refresher extends StatefulWidget {
  const Refresher({super.key, required this.active, required this.reload, required this.child});
  final bool active;
  final Future<void> Function() reload;
  final Widget child;
  @override
  State<Refresher> createState() => _RefresherState();
}

class _RefresherState extends State<Refresher> {
  Timer? _timer;
  void _set() {
    _timer?.cancel();
    _timer = widget.active ? Timer.periodic(const Duration(seconds: 4), (_) => widget.reload()) : null;
  }

  @override
  void initState() {
    super.initState();
    _set();
  }

  @override
  void didUpdateWidget(Refresher old) {
    super.didUpdateWidget(old);
    if (old.active != widget.active) _set();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

class AiTeamScreen extends StatelessWidget {
  const AiTeamScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    return LoadedPage(
      title: 'AI marketing team',
      path: 'team?limit=20',
      help: 'ai-team',
      children: (context, data, reload) {
        final o = data as Json, roles = (o['roles'] as List).cast<Json>(), items = (o['items'] as List).cast<Json>();
        Future<void> show(Widget page) async {
          await open(context, page);
          await reload();
        }

        String nameOf(String key) => roles.where((r) => r['key'] == key).firstOrNull?['name'] as String? ?? key;
        return [
          const Muted('They prepare work and propose steps. You decide what is carried out.'),
          const SizedBox(height: 12),
          if (!session.aiReady) const Panel(children: [Text('AI is not set up on this server yet, so assignments cannot run.')]),
          Refresher(
            active: items.any((t) => _running.contains(t['status'])),
            reload: reload,
            child: Panel(title: 'Latest assignments', children: [
              if (items.isEmpty) const Muted('No assignments yet. Choose a role below.'),
              for (final t in items)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(t['title'] as String),
                  subtitle: Text('${nameOf(t['role'] as String)}, ${ago(t['createdAt'] as String)}'),
                  trailing: StatusTag(t['status'] as String),
                  onTap: () => show(AgentTaskScreen(id: t['id'] as String)),
                ),
            ]),
          ),
          for (final r in roles)
            Panel(title: r['name'] as String, trailing: r['enabled'] == true ? null : const StatusTag('paused'), children: [
              Text(r['summary'] as String),
              const SizedBox(height: 8),
              for (final x in r['responsibilities'] as List) Muted('$x'),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 4, children: [
                if (session.can('write') && r['enabled'] == true)
                  for (final c in (r['capabilities'] as List).cast<Json>()) ActionChip(label: Text(c['label'] as String), onPressed: () => show(AssignScreen(role: r, capability: c))),
                if (session.can('manage')) TextButton(onPressed: () => show(RoleSettingsScreen(role: r)), child: const Text('Settings')),
              ]),
            ]),
        ];
      },
    );
  }
}

class AssignScreen extends StatefulWidget {
  const AssignScreen({super.key, required this.role, required this.capability, this.quarterId, this.week});
  final Json role, capability;
  final String? quarterId;
  final int? week;
  @override
  State<AssignScreen> createState() => _AssignScreenState();
}

class _AssignScreenState extends State<AssignScreen> {
  final _text = TextEditingController();
  late String? _plan = widget.quarterId;
  late int? _week = widget.week;
  bool _busy = false;
  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _assign(String? plan, int? week) async {
    if (!await allowAi(context) || !mounted) return;
    setState(() => _busy = true);
    final text = _text.text.trim();
    final made = await attempt(context, () => SessionScope.read(context).api.post('team', {'role': widget.role['key'], 'capability': widget.capability['key'], if (text.isNotEmpty) 'assignment': text, if (plan != null) 'quarterId': plan, if (week != null) 'week': week}));
    if (!mounted) return;
    setState(() => _busy = false);
    if (made is Map) await Navigator.pushReplacement<Object?, Object?>(context, MaterialPageRoute(builder: (_) => AgentTaskScreen(id: made['id'] as String)));
  }

  @override
  Widget build(BuildContext context) {
    final cap = widget.capability, scope = cap['scope'] as String?;
    List<Widget> form(String? plan, int? week, {bool ready = true}) => [
          TextField(controller: _text, minLines: 3, maxLines: 8, maxLength: 2000, decoration: const InputDecoration(labelText: 'Details', helperText: 'What to focus on, avoid or include', alignLabelWithHint: true)),
          const SizedBox(height: 16),
          BusyButton(label: 'Assign', busy: _busy, onPressed: ready ? () => _assign(plan, week) : null),
        ];
    return Scaffold(
      appBar: AppBar(title: Text(cap['label'] as String)),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text(widget.role['name'] as String, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 4),
        Text(cap['description'] as String),
        if (cap['needs'] != null) Padding(padding: const EdgeInsets.only(top: 8), child: Muted(cap['needs'] as String)),
        const SizedBox(height: 16),
        if (scope == null) ...form(null, null),
        if (scope != null)
          Loader(
            path: 'quarters',
            loading: const Center(child: CircularProgressIndicator()),
            builder: (context, data, _) {
              final plans = ((data as Json)['items'] as List).cast<Json>();
              final chosen = plans.where((p) => p['id'] == _plan).firstOrNull ?? plans.where((p) => p['status'] == 'active').firstOrNull ?? plans.firstOrNull;
              final week = scope == 'week' ? _week ?? (chosen?['currentWeek'] as int? ?? 0).clamp(0, 12) : null;
              return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                if (chosen == null) const Padding(padding: EdgeInsets.only(bottom: 16), child: Text('This needs a 90-day plan. Create one first.')),
                if (chosen != null) Choice(label: 'Plan', value: chosen['id'] as String, options: {for (final p in plans) p['id'] as String: p['name'] as String}, onChanged: (v) => setState(() => _plan = v)),
                const SizedBox(height: 16),
                if (chosen != null && week != null) ...[Choice(label: 'Week', value: '$week', options: {for (var i = 0; i < 13; i++) '$i': 'Week ${i + 1}'}, onChanged: (v) => setState(() => _week = int.parse(v))), const SizedBox(height: 16)],
                ...form(chosen?['id'] as String?, week, ready: chosen != null),
              ]);
            },
          ),
      ]),
    );
  }
}

class RoleSettingsScreen extends StatefulWidget {
  const RoleSettingsScreen({super.key, required this.role});
  final Json role;
  @override
  State<RoleSettingsScreen> createState() => _RoleSettingsScreenState();
}

class _RoleSettingsScreenState extends State<RoleSettingsScreen> {
  late final _text = TextEditingController(text: widget.role['instructions'] as String);
  late bool _on = widget.role['enabled'] == true, _drafts = widget.role['autonomy'] == 'drafts';
  bool _busy = false;
  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    final ok = await attempt(context, () => SessionScope.read(context).api.send('PUT', 'team/settings', body: {'role': widget.role['key'], 'enabled': _on, 'autonomy': _drafts ? 'drafts' : 'ask', 'instructions': _text.text.trim()}), done: 'Saved');
    if (!mounted) return;
    setState(() => _busy = false);
    if (ok != null) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(widget.role['name'] as String)),
        body: ListView(padding: const EdgeInsets.all(16), children: [
          SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('On'), value: _on, onChanged: (v) => setState(() => _on = v)),
          SwitchListTile(contentPadding: EdgeInsets.zero, title: const Text('Save drafts and tasks without asking'), subtitle: const Text('Replies, schedules, campaigns, budgets and objectives always wait for approval.'), value: _drafts, onChanged: (v) => setState(() => _drafts = v)),
          const SizedBox(height: 16),
          TextField(controller: _text, minLines: 4, maxLines: 10, maxLength: 3000, decoration: const InputDecoration(labelText: 'Standing instructions', alignLabelWithHint: true)),
          BusyButton(label: 'Save', busy: _busy, onPressed: _save),
        ]),
      );
}

class AgentTaskScreen extends StatefulWidget {
  const AgentTaskScreen({super.key, required this.id});
  final String id;
  @override
  State<AgentTaskScreen> createState() => _AgentTaskScreenState();
}

class _AgentTaskScreenState extends State<AgentTaskScreen> {
  final Set<String> _off = {};
  bool _busy = false;

  Future<void> _decide(List<String> approve, Future<void> Function() reload) async {
    setState(() => _busy = true);
    final ok = await attempt(context, () => SessionScope.read(context).api.post('team/${widget.id}', {'action': 'review', 'approve': approve}, const Duration(seconds: 90)));
    if (mounted) setState(() => _busy = false);
    if (ok != null) await reload();
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), write = session.can('write');
    return LoadedPage(
      title: 'Assignment',
      path: 'team/${widget.id}',
      children: (context, data, reload) {
        final t = data as Json, status = t['status'] as String, actions = (t['actions'] as List).cast<Json>(), findings = (t['findings'] as List? ?? const []).cast<Json>(), children = (t['children'] as List).cast<Json>();
        bool mayDo(Json a) => session.can(a['consequential'] == true ? 'approve' : 'write');
        final waiting = status == 'awaiting_approval', proposed = actions.where((a) => a['status'] == 'proposed').toList();
        final chosen = [for (final a in proposed) if (mayDo(a) && !_off.contains(a['id'])) a['id'] as String];
        return [
          Refresher(active: _running.contains(status), reload: reload, child: Row(children: [Expanded(child: Text(t['title'] as String, style: Theme.of(context).textTheme.titleLarge)), StatusTag(status)])),
          const SizedBox(height: 4),
          Muted('${t['roleName']}, given ${ago(t['createdAt'] as String)}${t['requestedBy'] == null ? '' : ' by ${t['requestedBy']}'}'),
          const SizedBox(height: 12),
          if (_running.contains(status)) const Panel(children: [Text('Working on it. You can leave this screen.')]),
          if (t['error'] != null)
            Panel(title: 'It did not work', children: [
              Text(t['error'] as String),
              if (status == 'failed' && write)
                TextButton(
                  onPressed: () async {
                    final next = await attempt(context, () => session.api.post('team/${widget.id}', {'action': 'retry'}));
                    if (next is Map && context.mounted) await Navigator.pushReplacement<Object?, Object?>(context, MaterialPageRoute(builder: (_) => AgentTaskScreen(id: next['id'] as String)));
                  },
                  child: const Text('Try again'),
                ),
            ]),
          if (t['summary'] != null) Panel(title: 'Summary', children: [SelectableText(t['summary'] as String), Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: () => reportAi(context, 'Assignment ${widget.id}'), child: const Text('Report this answer')))]),
          if (findings.isNotEmpty) Panel(title: 'Findings', children: [for (final f in findings) Padding(padding: const EdgeInsets.only(bottom: 12), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(f['finding'] as String), Muted('${f['basis'] == 'measured' ? 'Measured' : 'Estimate'}: ${f['evidence']}')]))]),
          if (actions.isNotEmpty) Padding(padding: const EdgeInsets.only(bottom: 8), child: Text('Proposals', style: Theme.of(context).textTheme.titleMedium)),
          for (final a in actions)
            Panel(children: [
              if (waiting && a['status'] == 'proposed')
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(a['label'] as String),
                  subtitle: mayDo(a) ? null : const Text('An approver has to decide this one'),
                  value: mayDo(a) && !_off.contains(a['id']),
                  onChanged: mayDo(a) ? (v) => setState(() => v == true ? _off.remove(a['id']) : _off.add(a['id'] as String)) : null,
                )
              else
                Row(children: [Expanded(child: Text(a['label'] as String, style: Theme.of(context).textTheme.titleSmall)), StatusTag(a['status'] as String)]),
              const SizedBox(height: 8),
              for (final e in (a['input'] as Json).entries)
                if (e.value != null && e.value != '' && !e.key.endsWith('Id')) Padding(padding: const EdgeInsets.only(bottom: 8), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(humanize(e.key), style: Theme.of(context).textTheme.labelMedium), Text(e.value is List ? (e.value as List).join(', ') : '${e.value}')])),
              if (a['result'] != null) Text(a['result'] as String, style: const TextStyle(fontWeight: FontWeight.w600)),
              if (a['error'] != null) Text(a['error'] as String, style: TextStyle(color: Theme.of(context).colorScheme.error)),
              if (a['href'] != null) Align(alignment: Alignment.centerLeft, child: TextButton(onPressed: () => openHref(context, a['href'] as String), child: const Text('Open'))),
            ]),
          if (waiting && write) ...[
            BusyButton(label: 'Carry out ${chosen.length} of ${proposed.length}', busy: _busy, onPressed: chosen.isEmpty ? null : () => _decide(chosen, reload)),
            const SizedBox(height: 8),
            OutlinedButton(onPressed: _busy ? null : () => _decide(const [], reload), child: const Text('Decline all')),
            const SizedBox(height: 8),
            const Muted('Proposals you leave unticked are declined.'),
          ],
          if (children.isNotEmpty) Panel(title: 'Passed on', children: [for (final c in children) ListTile(contentPadding: EdgeInsets.zero, title: Text(c['title'] as String), trailing: StatusTag(c['status'] as String), onTap: () => open(context, AgentTaskScreen(id: c['id'] as String)))]),
        ];
      },
    );
  }
}
