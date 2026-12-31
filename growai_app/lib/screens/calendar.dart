import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../forms.dart';
import '../session.dart';
import '../widgets.dart';

class CalendarScreen extends StatefulWidget {
  const CalendarScreen({super.key});
  @override
  State<CalendarScreen> createState() => _CalendarScreenState();
}

class _CalendarScreenState extends State<CalendarScreen> {
  late DateTime _month = DateTime(DateTime.now().year, DateTime.now().month);
  String _status = '';

  @override
  Widget build(BuildContext context) {
    final from = _month.toUtc().toIso8601String(), to = DateTime(_month.year, _month.month + 1).toUtc().toIso8601String();
    final writer = SessionScope.of(context).can('write');
    return LoadedPage(
      title: 'Calendar',
      path: 'posts?from=$from&to=$to&status=$_status',
      fab: writer ? (context, reload) => FloatingActionButton(tooltip: 'New post', onPressed: () async { if (await open(context, const PostEditor())) await reload(); }, child: const Icon(Icons.add)) : null,
      children: (context, data, reload) {
        final days = <String, List<Json>>{};
        for (final p in ((data as Json)['items'] as List).cast<Json>()) {
          days.putIfAbsent(dayLabel(DateTime.parse((p['publishedAt'] ?? p['scheduledAt']) as String).toLocal()), () => []).add(p);
        }
        return [
          Row(children: [
            IconButton(tooltip: 'Previous month', icon: const Icon(Icons.chevron_left), onPressed: () => setState(() => _month = DateTime(_month.year, _month.month - 1))),
            Expanded(child: Text('${dayLabel(_month).split(' ').last} ${_month.year}', textAlign: TextAlign.center, style: Theme.of(context).textTheme.titleMedium)),
            IconButton(tooltip: 'Next month', icon: const Icon(Icons.chevron_right), onPressed: () => setState(() => _month = DateTime(_month.year, _month.month + 1))),
          ]),
          const SizedBox(height: 8),
          Choice(label: 'Status', value: _status, options: {'': 'Any status', for (final s in const ['draft', 'pending_approval', 'scheduled', 'needs_manual', 'published', 'failed']) s: statusName(s)}, onChanged: (v) => setState(() => _status = v)),
          const SizedBox(height: 16),
          if (days.isEmpty) const EmptyNote('Nothing planned here'),
          for (final e in days.entries) ...[
            Padding(padding: const EdgeInsets.only(top: 8, bottom: 8), child: Text(e.key, style: Theme.of(context).textTheme.titleSmall)),
            for (final p in e.value)
              Panel(
                onTap: () async {
                  await open(context, PostScreen(id: p['id'] as String));
                  await reload();
                },
                children: [Text((p['title'] ?? p['content']) as String, maxLines: 2, overflow: TextOverflow.ellipsis), const SizedBox(height: 8), Row(children: [Expanded(child: Muted('${p['platform']}, ${moment((p['publishedAt'] ?? p['scheduledAt']) as String).split(', ').last}')), StatusTag(p['status'] as String)])],
              ),
          ],
        ];
      },
    );
  }
}

class PostScreen extends StatelessWidget {
  const PostScreen({super.key, required this.id});
  final String id;
  static const _metrics = ['reach', 'likes', 'comments', 'shares', 'saves', 'clicks'];

  @override
  Widget build(BuildContext context) => LoadedPage(
        title: 'Post',
        path: 'posts/$id',
        children: (context, data, reload) {
          final p = data as Json, session = SessionScope.read(context), status = p['status'] as String;
          final write = session.can('write'), approve = session.can('approve');
          final metric = p['metric'] as Json?;
          final text = [p['content'], p['linkUrl'], p['hashtags']].whereType<String>().join('\n\n');
          Future<void> act(String action, {Json extra = const {}, String? done}) async {
            if (await attempt(context, () => session.api.post('posts/$id', {'action': action, ...extra}), done: done) != null || action == 'approve') await reload(); // also when somebody changed it meanwhile
          }

          return [
            Wrap(spacing: 8, runSpacing: 4, crossAxisAlignment: WrapCrossAlignment.center, children: [StatusTag(status), Muted('${p['platform']}, ${moment((p['publishedAt'] ?? p['scheduledAt']) as String)}')]),
            const SizedBox(height: 12),
            if (p['lastError'] != null) Panel(title: 'What happened', children: [Text(p['lastError'] as String)]),
            Panel(title: p['title'] as String?, children: [SelectableText(text)]),
            Wrap(spacing: 8, runSpacing: 8, children: [
              if (status == 'pending_approval' && approve) ...[
                FilledButton(onPressed: () => act('approve', extra: {'seen': p['updatedAt']}, done: 'Approved'), child: const Text('Approve')),
                OutlinedButton(
                  onPressed: () async {
                    final note = await askText(context, 'What should change?', action: 'Send back');
                    if (note != null) await act('reject', extra: {if (note.isNotEmpty) 'note': note}, done: 'Sent back to the author');
                  },
                  child: const Text('Request changes'),
                ),
              ],
              OutlinedButton(onPressed: () => copyText(context, text), child: const Text('Copy text')),
              if (write && status == 'failed' && p['mode'] == 'auto') FilledButton(onPressed: () => act('retry', done: 'Trying again now'), child: const Text('Try again')),
              if (write && const ['needs_manual', 'failed', 'scheduled'].contains(status)) OutlinedButton(onPressed: () => act('mark_published', done: 'Marked as published'), child: const Text('I posted it')),
              if (write && const ['draft', 'pending_approval', 'scheduled', 'failed', 'needs_manual'].contains(status))
                OutlinedButton(
                  onPressed: () async {
                    if (await open(context, PostEditor(post: p))) await reload();
                  },
                  child: const Text('Edit'),
                ),
              if (write && status != 'publishing')
                TextButton(
                  onPressed: () async {
                    if (!await confirm(context, 'Delete this post?', status == 'published' ? 'This removes it from GrowAI only. The post on the platform stays up.' : 'This cannot be undone.', 'Delete') || !context.mounted) return;
                    if (await attempt(context, () => session.api.send('DELETE', 'posts/$id')) != null && context.mounted) Navigator.pop(context);
                  },
                  child: const Text('Delete'),
                ),
              if (p['externalUrl'] != null) TextButton(onPressed: () => openWeb(context, p['externalUrl'] as String), child: Text('View on ${p['platform']}')),
            ]),
            const SizedBox(height: 16),
            if (status == 'published')
              Panel(title: 'Results', children: [
                if (metric == null) const Muted('Add the figures the platform shows you. They power your best-time analysis.'),
                if (metric != null) Text([for (final m in _metrics) if (metric[m] != null) '${humanize(m)}: ${number(metric[m] as num)}'].join('   ')),
                if (write && metric?['source'] != 'api')
                  Align(
                    alignment: Alignment.centerLeft,
                    child: TextButton(
                      onPressed: () async {
                        final values = await showDialog<Json>(context: context, builder: (_) => _MetricsDialog(names: _metrics, current: metric ?? const {}));
                        if (values != null) await act('metrics', extra: values, done: 'Results saved');
                      },
                      child: Text(metric == null ? 'Add results' : 'Update results'),
                    ),
                  ),
              ]),
          ];
        },
      );
}

class MediaChooser extends StatelessWidget {
  const MediaChooser({super.key});
  @override
  Widget build(BuildContext context) {
    final api = SessionScope.of(context).api;
    return LoadedPage(
      title: 'Choose an image or a video',
      path: 'media?limit=60&kind=image,video',
      children: (context, data, _) {
        final items = ((data as Json)['items'] as List).cast<Json>();
        return [
          const Muted('The one you choose gets a public link: anyone with the link can see it.'),
          const SizedBox(height: 12),
          if (items.isEmpty) const EmptyNote('Nothing here yet', body: 'Upload one under More, Media.'),
          for (final a in items)
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: ExcludeSemantics(child: a['kind'] == 'video' ? const SizedBox(width: 56, child: Icon(Icons.movie_outlined)) : Image.network('${api.uri('media/${a['id']}')}', headers: api.headers, width: 56, height: 56, fit: BoxFit.cover, cacheHeight: 168, errorBuilder: (_, __, ___) => const SizedBox(width: 56, child: Icon(Icons.image_not_supported_outlined)))),
              title: Text(a['name'] as String),
              onTap: () async {
                final open = a['publicKey'] != null ? a : await attempt(context, () => api.send('PATCH', 'media/${a['id']}', body: {'public': true}));
                if (open is Map && context.mounted) Navigator.pop(context, '${api.baseUrl}/m/${open['publicKey']}${a['kind'] == 'video' ? '.mp4' : ''}');
              },
            ),
        ];
      },
    );
  }
}

class _MetricsDialog extends StatefulWidget {
  const _MetricsDialog({required this.names, required this.current});
  final List<String> names;
  final Json current;
  @override
  State<_MetricsDialog> createState() => _MetricsDialogState();
}

class _MetricsDialogState extends State<_MetricsDialog> {
  late final Map<String, TextEditingController> _text = {for (final n in widget.names) n: TextEditingController(text: '${widget.current[n] ?? ''}')};
  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: const Text('Results'),
        content: SingleChildScrollView(child: Column(children: [for (final n in widget.names) Padding(padding: const EdgeInsets.only(bottom: 12), child: TextField(controller: _text[n], keyboardType: TextInputType.number, decoration: InputDecoration(labelText: humanize(n))))])),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(context, <String, dynamic>{for (final e in _text.entries) if (int.tryParse(e.value.text.trim()) != null) e.key: int.parse(e.value.text.trim())}), child: const Text('Save')),
        ],
      );
}

class PostEditor extends StatefulWidget {
  const PostEditor({super.key, this.post, this.content = '', this.hashtags = '', this.platform});
  final Json? post;
  final String content, hashtags;
  final String? platform;
  @override
  State<PostEditor> createState() => _PostEditorState();
}

class _PostEditorState extends State<PostEditor> {
  late final _content = TextEditingController(text: widget.post?['content'] as String? ?? widget.content);
  late final _hashtags = TextEditingController(text: widget.post?['hashtags'] as String? ?? widget.hashtags);
  late final _title = TextEditingController(text: widget.post?['title'] as String? ?? '');
  late final _link = TextEditingController(text: widget.post?['linkUrl'] as String? ?? '');
  late final _media = TextEditingController(text: widget.post?['mediaUrl'] as String? ?? '');
  late DateTime _at = widget.post == null ? DateTime.now().add(const Duration(hours: 1)) : DateTime.parse(widget.post!['scheduledAt'] as String).toLocal();
  late String _platform, _campaign = widget.post?['campaignId'] as String? ?? '', _account = widget.post?['socialAccountId'] as String? ?? '';
  String _repeat = '', _reminder = '';
  bool _busy = false, _ready = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    _ready = true;
    final mine = (SessionScope.read(context).workspace['platforms'] as List).cast<String>();
    _platform = widget.post?['platform'] as String? ?? widget.platform ?? (mine.isEmpty ? 'Instagram' : mine.first);
    _reminder = '${widget.post?['reminderMinutes'] ?? ''}';
  }

  @override
  void dispose() {
    for (final c in [_content, _hashtags, _title, _link, _media]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pick() async {
    final day = await showDatePicker(context: context, initialDate: _at, firstDate: DateTime(2020), lastDate: DateTime(2100));
    if (day == null || !mounted) return;
    final time = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(_at));
    if (time != null) setState(() => _at = DateTime(day.year, day.month, day.day, time.hour, time.minute));
  }

  /// Networks fetch the image themselves, so choosing one gives it a public link.
  Future<void> _pickMedia() async {
    final link = await Navigator.push<String>(context, MaterialPageRoute(builder: (_) => const MediaChooser()));
    if (link != null && mounted) setState(() => _media.text = link);
  }

  Future<void> _save(String status) async {
    if (_content.text.trim().isEmpty) return say(context, 'Write something first');
    setState(() => _busy = true);
    String? orNull(TextEditingController c) => c.text.trim().isEmpty ? null : c.text.trim();
    final id = widget.post?['id'], api = SessionScope.read(context).api;
    // The server checks platform limits, plan limits and approval, exactly as it does for the web app.
    final body = <String, dynamic>{
      'content': _content.text.trim(), 'platform': _platform, 'scheduledAt': _at.toUtc().toIso8601String(), 'status': status,
      'hashtags': orNull(_hashtags), 'title': orNull(_title), 'linkUrl': orNull(_link), 'mediaUrl': orNull(_media), 'campaignId': _campaign.isEmpty ? null : _campaign,
      'socialAccountId': _account.isEmpty ? null : _account, 'mode': _account.isEmpty ? 'reminder' : 'auto', 'reminderMinutes': int.tryParse(_reminder),
      if (id == null && _repeat.isNotEmpty) 'recurrence': _repeat,
    };
    final saved = await attempt(context, () => api.send(id == null ? 'POST' : 'PATCH', id == null ? 'posts' : 'posts/$id', body: body));
    if (!mounted) return;
    setState(() => _busy = false);
    if (saved != null) Navigator.pop(context, saved);
  }

  @override
  Widget build(BuildContext context) {
    final schema = SessionScope.of(context).schema;
    final cap = (schema['capabilities'] as Json)[_platform] as Json, limit = cap['maxChars'] as int;
    const gap = SizedBox(height: 16);
    return Scaffold(
      appBar: AppBar(title: Text(widget.post == null ? 'New post' : 'Edit post')),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Choice(label: 'Platform', value: _platform, options: {for (final p in schema['platforms'] as List) '$p': '$p'}, onChanged: (v) => setState(() { _platform = v; _account = ''; })),
        gap,
        ListTile(shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8), side: BorderSide(color: Theme.of(context).colorScheme.outline)), title: Text(moment(_at.toIso8601String())), subtitle: const Text("Your phone's time"), trailing: const Icon(Icons.schedule), onTap: _pick),
        gap,
        TextField(controller: _content, minLines: 6, maxLines: null, onChanged: (_) => setState(() {}), decoration: InputDecoration(labelText: 'Post', alignLabelWithHint: true, helperText: '${_content.text.runes.length} of $limit characters, before hashtags')),
        gap,
        TextField(controller: _hashtags, decoration: const InputDecoration(labelText: 'Hashtags')),
        gap,
        Loader(
          path: 'social',
          loading: const SizedBox.shrink(),
          builder: (context, data, _) {
            final accounts = ((data as Json)['accounts'] as List).cast<Json>().where((a) => a['platform'] == _platform && a['status'] == 'connected');
            return Choice(label: 'How it goes out', value: _account, options: {'': 'Remind me and I will post it', for (final a in accounts) '${a['id']}': 'Publish as ${a['handle']}'}, onChanged: (v) => setState(() => _account = v));
          },
        ),
        Padding(padding: const EdgeInsets.only(top: 6), child: Muted(cap['requirement'] as String)),
        ExpansionTile(tilePadding: EdgeInsets.zero, title: const Text('More options'), childrenPadding: const EdgeInsets.symmetric(vertical: 8), children: [
          TextField(controller: _title, decoration: InputDecoration(labelText: cap['requiresTitle'] == true ? 'Title *' : 'Title')),
          gap,
          TextField(controller: _link, keyboardType: TextInputType.url, decoration: const InputDecoration(labelText: 'Link')),
          gap,
          TextField(controller: _media, keyboardType: TextInputType.url, decoration: InputDecoration(labelText: cap['requiresImage'] == true ? 'Image or video link *' : 'Image or video link')),
          Align(alignment: Alignment.centerLeft, child: TextButton.icon(icon: const Icon(Icons.photo_library_outlined), label: const Text('Choose from Media'), onPressed: _pickMedia)),
          gap,
          if (widget.post == null) ...[Choice(label: 'Repeat', value: _repeat, options: const {'': 'Does not repeat', 'daily': 'Every day', 'weekly': 'Every week', 'monthly': 'Every month'}, onChanged: (v) => setState(() => _repeat = v)), gap],
          Choice(label: 'Remind me before', value: _reminder, options: const {'': 'No early reminder', '15': '15 minutes', '60': '1 hour', '1440': '1 day'}, onChanged: (v) => setState(() => _reminder = v)),
          gap,
          RelationChoice(label: 'Campaign', resource: 'campaigns', titleField: 'name', value: _campaign, onChanged: (v) => setState(() => _campaign = v)),
        ]),
        gap,
        BusyButton(label: 'Schedule', busy: _busy, onPressed: () => _save('scheduled')),
        TextButton(onPressed: _busy ? null : () => _save('draft'), child: const Text('Save as draft')),
      ]),
    );
  }
}
