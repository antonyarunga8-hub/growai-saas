import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../session.dart';
import '../widgets.dart';
import 'calendar.dart';

class StudioScreen extends StatelessWidget {
  const StudioScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), tools = (session.schema['tools'] as List).cast<Json>();
    return Scaffold(
      appBar: AppBar(title: const Text('Studio'), actions: [IconButton(tooltip: 'History', icon: const Icon(Icons.history), onPressed: () => open(context, const HistoryScreen()))]),
      body: ListView(children: [
        if (!session.aiReady) const Padding(padding: EdgeInsets.all(16), child: Text('AI generation is switched off on this server.')),
        for (final group in const ['Write', 'Plan', 'Video', 'Refine']) ...[
          Padding(padding: const EdgeInsets.fromLTRB(16, 20, 16, 4), child: Text(group, style: Theme.of(context).textTheme.titleSmall)),
          for (final t in tools.where((t) => t['group'] == group)) ListTile(title: Text(t['label'] as String), subtitle: Text(t['description'] as String), trailing: const Icon(Icons.chevron_right), onTap: () => open(context, ToolScreen(tool: t['key'] as String))),
        ],
      ]),
    );
  }
}

class ToolScreen extends StatefulWidget {
  const ToolScreen({super.key, required this.tool, this.initial = const {}});
  final String tool;
  final Map<String, String> initial;
  @override
  State<ToolScreen> createState() => _ToolScreenState();
}

class _ToolScreenState extends State<ToolScreen> {
  final _form = GlobalKey<FormState>();
  final Map<String, TextEditingController> _text = {};
  final List<Json> _results = [];
  bool _busy = false;

  TextEditingController _controller(String name) => _text.putIfAbsent(name, () => TextEditingController(text: widget.initial[name] ?? ''));
  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _generate([Json? input]) async {
    if (input == null && !_form.currentState!.validate()) return;
    if (!await allowAi(context) || !mounted) return;
    setState(() => _busy = true);
    final api = SessionScope.read(context).api;
    final result = await attempt(context, () => api.post('ai/${widget.tool}', input ?? {for (final e in _text.entries) e.key: e.value.text.trim()}, const Duration(seconds: 120)));
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (result != null) _results.insert(0, result as Json);
    });
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    final tool = (session.schema['tools'] as List).cast<Json>().where((t) => t['key'] == widget.tool).firstOrNull;
    if (tool == null) return Scaffold(appBar: AppBar(), body: const EmptyNote('This tool is no longer available'));
    return Scaffold(
      appBar: AppBar(title: Text(tool['label'] as String)),
      body: Form(
        key: _form,
        child: ListView(padding: const EdgeInsets.all(16), children: [
          Muted(tool['description'] as String),
          const SizedBox(height: 16),
          for (final i in (tool['inputs'] as List).cast<Json>())
            Padding(
              padding: const EdgeInsets.only(bottom: 16),
              child: i['type'] == 'select'
                  ? Choice(label: i['label'] as String, value: _controller(i['name'] as String).text, options: {'': 'Any', for (final o in i['options'] as List) '$o': '$o'}, onChanged: (v) => setState(() => _controller(i['name'] as String).text = v))
                  : TextFormField(
                      controller: _controller(i['name'] as String),
                      minLines: i['type'] == 'long' ? 5 : 1,
                      maxLines: i['type'] == 'long' ? null : 1,
                      decoration: InputDecoration(labelText: i['label'] as String, hintText: i['placeholder'] as String?, alignLabelWithHint: true),
                      validator: (v) => i['required'] == true && (v ?? '').trim().isEmpty ? 'This is needed' : null,
                    ),
            ),
          BusyButton(label: 'Generate', busy: _busy, onPressed: session.aiReady && session.can('write') ? _generate : null),
          const SizedBox(height: 8),
          const Muted('AI can be wrong. Check facts and make it sound like you before you publish.'),
          const SizedBox(height: 16),
          for (final r in _results) GenerationPanel(key: ValueKey(r['id']), item: r, onDeleted: () => setState(() => _results.remove(r)), onRegenerate: _busy ? null : () => _generate(r['input'] as Json)),
        ]),
      ),
    );
  }
}

/// Readable text for any tool's result.
String outputText(Object? value) {
  if (value == null || value == '') return '';
  if (value is List) {
    if (value.isNotEmpty && value.every((v) => v is String && v.startsWith('#'))) return value.join(' ');
    return value.map(outputText).where((t) => t.isNotEmpty).join(value.any((v) => v is Map) ? '\n\n' : '\n');
  }
  if (value is Map) {
    return [
      for (final e in value.entries)
        if (outputText(e.value).isNotEmpty) '${humanize('${e.key}')}${e.value is List || e.value is Map ? '\n' : ': '}${outputText(e.value)}',
    ].join('\n');
  }
  return '$value';
}

class GenerationPanel extends StatefulWidget {
  const GenerationPanel({super.key, required this.item, required this.onDeleted, this.onRegenerate});
  final Json item;
  final VoidCallback onDeleted;
  final VoidCallback? onRegenerate;
  @override
  State<GenerationPanel> createState() => _GenerationPanelState();
}

class _GenerationPanelState extends State<GenerationPanel> {
  late bool _favorite = widget.item['favorite'] == true;

  @override
  Widget build(BuildContext context) {
    final item = widget.item, output = item['output'] as Json, session = SessionScope.read(context), write = session.can('write');
    final id = item['id'] as String, tags = output['hashtags'];
    final post = switch (item['tool']) {
      'caption' => [output['hook'], output['caption'], output['callToAction']].whereType<String>().join('\n\n'),
      'linkedin' => output['post'] as String?,
      'carousel' => output['caption'] as String?,
      'rewrite' => output['rewritten'] as String?,
      'polish' => output['corrected'] as String?,
      _ => null,
    };
    return Panel(
      title: item['title'] as String,
      trailing: write
          ? IconButton(
              tooltip: _favorite ? 'Remove from favourites' : 'Add to favourites',
              icon: Icon(_favorite ? Icons.star : Icons.star_border),
              onPressed: () async {
                final next = !_favorite;
                if (await attempt(context, () => session.api.send('PATCH', 'generations/$id', body: {'favorite': next})) != null && mounted) setState(() => _favorite = next);
              },
            )
          : null,
      children: [
        for (final e in output.entries)
          if (outputText(e.value).isNotEmpty) Padding(padding: const EdgeInsets.only(bottom: 12), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(humanize(e.key), style: Theme.of(context).textTheme.labelMedium), SelectableText(outputText(e.value))])),
        Wrap(spacing: 8, children: [
          OutlinedButton(onPressed: () => copyText(context, post == null ? outputText(output) : [post, if (tags is List) tags.join(' ')].join('\n\n')), child: const Text('Copy')),
          if (write && post != null) OutlinedButton(onPressed: () => open(context, PostEditor(content: post, hashtags: tags is List ? tags.join(' ') : '', platform: (item['platform'] as String?)?.isEmpty ?? true ? null : item['platform'] as String)), child: const Text('Schedule')),
          if (write && widget.onRegenerate != null) TextButton(onPressed: widget.onRegenerate, child: const Text('Regenerate')),
          TextButton(onPressed: () => reportAi(context, 'Studio result $id'), child: const Text('Report')),
          if (write)
            TextButton(
              onPressed: () async {
                if (!await confirm(context, 'Delete this result?', 'It is removed for everyone in this workspace.', 'Delete') || !context.mounted) return;
                if (await attempt(context, () => session.api.send('DELETE', 'generations/$id')) != null) widget.onDeleted();
              },
              child: const Text('Delete'),
            ),
        ]),
      ],
    );
  }
}

class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key});
  @override
  Widget build(BuildContext context) => LoadedPage(
        title: 'Studio history',
        path: 'generations?limit=50',
        children: (context, data, reload) {
          final items = ((data as Json)['items'] as List).cast<Json>();
          return [if (items.isEmpty) const EmptyNote('No history yet', body: 'Everything you generate is kept here.'), for (final g in items) GenerationPanel(key: ValueKey(g['id']), item: g, onDeleted: reload)];
        },
      );
}
