import 'package:flutter/material.dart';

import '../api.dart';
import '../session.dart';
import '../widgets.dart';
import 'shell.dart';

/// All guided tours, with the place this person reached in each. The same tours and progress as on the web.
class ToursScreen extends StatelessWidget {
  const ToursScreen({super.key});
  @override
  Widget build(BuildContext context) => LoadedPage(
        title: 'Guided tours',
        path: 'tutorials',
        children: (context, data, reload) {
          final o = data as Json, tours = (o['tutorials'] as List).cast<Json>(), progress = (o['progress'] as List).cast<Json>(), facts = o['facts'] as Json;
          return [
            Muted('${progress.where((p) => p['status'] == 'completed').length} of ${tours.length} finished'),
            const SizedBox(height: 12),
            for (final t in tours) _tile(context, t, progress.where((p) => p['tutorialId'] == t['id']).firstOrNull, facts, reload),
          ];
        },
      );

  Widget _tile(BuildContext context, Json t, Json? p, Json facts, Future<void> Function() reload) {
    final goal = t['goal'] as Json?, step = p?['step'] as int? ?? 0, finished = p?['status'] == 'completed';
    Future<void> begin(int at) async {
      await open(context, TourScreen(id: t['id'] as String, start: at));
      await reload();
    }

    return Panel(title: t['title'] as String, trailing: finished ? const StatusTag('completed') : null, children: [
      Text(t['summary'] as String),
      if (goal != null) Padding(padding: const EdgeInsets.only(top: 4), child: Muted('${facts[goal['fact']] == true ? 'Done' : 'Still to do'}: ${(goal['label'] as String).toLowerCase()}')),
      const SizedBox(height: 8),
      Wrap(spacing: 8, children: [
        if (!finished && step > 0) FilledButton(onPressed: () => begin(step), child: Text('Continue from step ${step + 1}')),
        OutlinedButton(onPressed: () => begin(0), child: Text(p == null ? 'Start' : 'Start again')),
      ]),
    ]);
  }
}

class TourScreen extends StatefulWidget {
  const TourScreen({super.key, required this.id, this.start = 0});
  final String id;
  final int start;
  @override
  State<TourScreen> createState() => _TourScreenState();
}

class _TourScreenState extends State<TourScreen> {
  late int _at = widget.start;
  bool _saved = true;

  Future<void> _save(String status) async {
    final api = SessionScope.read(context).api;
    try {
      await api.post('tutorials', {'tutorialId': widget.id, 'step': _at, 'status': status});
      _saved = true;
    } on ApiException {
      _saved = false;
    }
    if (mounted) setState(() {});
  }

  Future<void> _go(int to) async {
    setState(() => _at = to);
    await _save('started');
  }

  Future<void> _end(String status) async {
    await _save(status);
    if (mounted) Navigator.pop(context, true);
  }

  @override
  Widget build(BuildContext context) => Loader(
        path: 'tutorials',
        frame: (body) => Scaffold(appBar: AppBar(title: const Text('Tour')), body: body),
        builder: (context, data, _) {
          final o = data as Json, tour = (o['tutorials'] as List).cast<Json>().firstWhere((t) => t['id'] == widget.id), steps = (tour['steps'] as List).cast<Json>();
          final at = _at.clamp(0, steps.length - 1), step = steps[at], last = at == steps.length - 1, goal = tour['goal'] as Json?;
          return Scaffold(
            appBar: AppBar(title: Text(tour['title'] as String), actions: [TextButton(onPressed: () => _end('dismissed'), child: const Text('Stop'))]),
            body: SafeArea(
              child: Column(children: [
                LinearProgressIndicator(value: (at + 1) / steps.length, semanticsLabel: 'Step ${at + 1} of ${steps.length}'),
                Expanded(
                  child: ListView(padding: const EdgeInsets.all(24), children: [
                    Muted('Step ${at + 1} of ${steps.length}'),
                    const SizedBox(height: 8),
                    Semantics(liveRegion: true, child: Text(step['title'] as String, style: Theme.of(context).textTheme.headlineSmall)),
                    const SizedBox(height: 12),
                    Text(step['mobile'] as String? ?? step['body'] as String, style: Theme.of(context).textTheme.bodyLarge),
                    if (at == 0 && tour['note'] != null) Padding(padding: const EdgeInsets.only(top: 16), child: Muted(tour['note'] as String)),
                    if (last && goal != null) Padding(padding: const EdgeInsets.only(top: 16), child: Muted('${(o['facts'] as Json)[goal['fact']] == true ? 'Already done' : 'Still to do'}: ${(goal['label'] as String).toLowerCase()}.')),
                    if (!_saved) const Padding(padding: EdgeInsets.only(top: 16), child: Text('Your place in the tour could not be saved.')),
                    const SizedBox(height: 24),
                    if (step['href'] != null) Align(alignment: Alignment.centerLeft, child: OutlinedButton(onPressed: () => openHref(context, step['href'] as String), child: const Text('Open this screen'))),
                  ]),
                ),
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(children: [
                    if (at > 0) OutlinedButton(onPressed: () => _go(at - 1), child: const Text('Back')),
                    const Spacer(),
                    FilledButton(onPressed: () => last ? _end('completed') : _go(at + 1), child: Text(last ? 'Finish' : 'Next')),
                  ]),
                ),
              ]),
            ),
          );
        },
      );
}
