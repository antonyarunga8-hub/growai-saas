import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../session.dart';
import '../widgets.dart';

class InboxScreen extends StatefulWidget {
  const InboxScreen({super.key});
  @override
  State<InboxScreen> createState() => _InboxScreenState();
}

class _InboxScreenState extends State<InboxScreen> {
  String _status = 'open';
  @override
  Widget build(BuildContext context) => LoadedPage(
        title: 'Inbox',
        path: 'inbox?status=$_status&limit=50',
        children: (context, data, reload) {
          final items = ((data as Json)['items'] as List).cast<Json>();
          return [
            Choice(label: 'Show', value: _status, options: const {'open': 'Open', 'pending': 'Waiting on them', 'closed': 'Closed', '': 'All'}, onChanged: (v) => setState(() => _status = v)),
            const SizedBox(height: 16),
            if (items.isEmpty) const EmptyNote('Nothing here', body: 'Comments are collected every 30 minutes from connected Facebook Pages, Instagram and YouTube accounts.'),
            for (final c in items)
              Panel(
                onTap: () async {
                  await open(context, ConversationScreen(id: c['id'] as String));
                  await reload();
                },
                children: [
                  Row(children: [Expanded(child: Text(c['participant'] as String, style: Theme.of(context).textTheme.titleSmall)), Muted(ago(c['lastMessageAt'] as String))]),
                  if ((c['messages'] as List).isNotEmpty) Text(((c['messages'] as List).first as Json)['body'] as String, maxLines: 2, overflow: TextOverflow.ellipsis),
                  const SizedBox(height: 8),
                  Row(children: [Muted(c['platform'] as String), const SizedBox(width: 8), if (c['sentiment'] != null) StatusTag(c['sentiment'] as String)]),
                ],
              ),
          ];
        },
      );
}

class ConversationScreen extends StatefulWidget {
  const ConversationScreen({super.key, required this.id});
  final String id;
  @override
  State<ConversationScreen> createState() => _ConversationScreenState();
}

class _ConversationScreenState extends State<ConversationScreen> {
  final _text = TextEditingController();
  bool _busy = false;
  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<Object?> _run(Future<dynamic> Function() work, {String? done}) async {
    setState(() => _busy = true);
    final result = await attempt(context, work, done: done);
    if (mounted) setState(() => _busy = false);
    return result;
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), api = session.api, path = 'inbox/${widget.id}', scheme = Theme.of(context).colorScheme;
    return LoadedPage(
      title: 'Conversation',
      path: path,
      children: (context, data, reload) {
        final c = data as Json, canReply = c['canReply'] == true, closed = c['status'] == 'closed';
        Future<void> send(String action) async {
          final text = _text.text.trim();
          if (text.isEmpty) return;
          if (await _run(() => api.post(path, {'action': action, 'text': text}), done: action == 'reply' ? 'Reply sent' : null) != null) {
            _text.clear();
            await reload();
          }
        }

        return [
          Row(children: [Expanded(child: Text(c['participant'] as String, style: Theme.of(context).textTheme.titleLarge)), StatusTag(c['status'] as String)]),
          Muted([c['platform'], c['subject']].whereType<String>().join(', ')),
          const SizedBox(height: 16),
          for (final m in (c['messages'] as List).cast<Json>())
            Align(
              alignment: m['direction'] == 'in' ? Alignment.centerLeft : Alignment.centerRight,
              child: Container(
                constraints: const BoxConstraints(maxWidth: 320),
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: m['direction'] == 'in' ? scheme.surfaceContainerHighest : m['direction'] == 'out' ? scheme.primaryContainer : scheme.tertiaryContainer, borderRadius: BorderRadius.circular(12)),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(m['body'] as String), const SizedBox(height: 4), Text('${m['direction'] == 'note' ? 'Private note, ' : ''}${m['author']}, ${ago(m['sentAt'] as String)}', style: Theme.of(context).textTheme.bodySmall)]),
              ),
            ),
          if (session.can('write')) ...[
            if (!canReply) Muted('Replies cannot be sent from here. Copy your answer and post it on ${c['platform']}.'),
            const SizedBox(height: 8),
            TextField(controller: _text, minLines: 3, maxLines: 8, maxLength: 2000, decoration: const InputDecoration(labelText: 'Reply or private note', alignLabelWithHint: true)),
            Wrap(spacing: 8, runSpacing: 4, children: [
              if (canReply) FilledButton(onPressed: _busy ? null : () => send('reply'), child: const Text('Send reply')),
              OutlinedButton(onPressed: _busy ? null : () => send('note'), child: const Text('Add note')),
              if (session.aiReady)
                TextButton(
                  onPressed: _busy
                      ? null
                      : () async {
                          final r = await _run(() => api.post(path, {'action': 'assist'}, const Duration(seconds: 120)));
                          if (r is Map) _text.text = r['suggestedReply'] as String? ?? '';
                          await reload();
                        },
                  child: const Text('Suggest a reply'),
                ),
              if (c['contact'] == null) TextButton(onPressed: _busy ? null : () async { if (await _run(() => api.post(path, {'action': 'create_contact'}), done: 'Added to your audience') != null) await reload(); }, child: const Text('Add to audience')),
              TextButton(onPressed: _busy ? null : () async { if (await _run(() => api.send('PATCH', path, body: {'status': closed ? 'open' : 'closed'})) != null) await reload(); }, child: Text(closed ? 'Reopen' : 'Close')),
            ]),
          ],
        ];
      },
    );
  }
}
