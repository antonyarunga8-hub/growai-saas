import 'dart:async';

import 'package:flutter/material.dart';

import '../api.dart';
import '../format.dart';
import '../forms.dart';
import '../session.dart';
import '../widgets.dart';

/// Every CRM and CMS module, drawn from the server's definitions.
class ModuleScreen extends StatelessWidget {
  const ModuleScreen({super.key, required this.area, required this.module, this.view});
  final String area, module;
  final String? view;
  @override
  Widget build(BuildContext context) {
    final def = (SessionScope.of(context).schema[area] as List).cast<Json>().where((m) => m['key'] == module).firstOrNull;
    if (def == null) return Scaffold(appBar: AppBar(), body: const EmptyNote('This area is not available'));
    final views = (def['views'] as List).cast<Json>();
    final start = views.indexWhere((v) => (v['label'] as String).toLowerCase().replaceAll(RegExp(r'\W+'), '-') == view);
    return DefaultTabController(
      length: views.length,
      initialIndex: start < 0 ? 0 : start,
      child: Scaffold(
        appBar: AppBar(title: Text(def['title'] as String), bottom: TabBar(isScrollable: true, tabs: [for (final v in views) Tab(text: v['label'] as String)])),
        body: TabBarView(children: [for (final v in views) RecordList(key: ValueKey(v['label']), resource: v['resource'] as String, filter: (v['filter'] as Json?) ?? const {})]),
      ),
    );
  }
}

String showValue(Json field, Json row, String currency) {
  final relation = field['relation'] as Json?, value = row[field['name']];
  if (relation != null) return '${(row[relation['as']] as Json?)?[relation['label']] ?? '—'}';
  if (value == null || value == '' || (value is List && value.isEmpty)) return '—';
  return switch (field['type']) {
    'money' => money(value as num, currency),
    'number' => number(value as num),
    'date' => dateOnly(value as String),
    'bool' => value == true ? 'Yes' : 'No',
    'tags' => (value as List).join(', '),
    'select' => humanize('$value'),
    _ => '$value',
  };
}

class RecordList extends StatefulWidget {
  const RecordList({super.key, required this.resource, this.filter = const {}});
  final String resource;
  final Json filter;
  @override
  State<RecordList> createState() => _RecordListState();
}

class _RecordListState extends State<RecordList> with AutomaticKeepAliveClientMixin {
  String _query = '';
  int _limit = 30;
  Timer? _typing;
  @override
  bool get wantKeepAlive => true;
  @override
  void dispose() {
    _typing?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final session = SessionScope.of(context), def = session.resource(widget.resource);
    final fields = (def['fields'] as List).cast<Json>(), title = def['title'] as String;
    final columns = fields.where((f) => f['list'] == true && f['name'] != title && f['name'] != def['board']).take(3).toList();
    final query = Uri(queryParameters: {...widget.filter.map((k, v) => MapEntry(k, '$v')), if (_query.isNotEmpty) 'q': _query, 'limit': '$_limit'}).query;
    return Column(children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
        child: Row(children: [
          Expanded(
            child: TextField(
              decoration: InputDecoration(hintText: 'Search ${(def['plural'] as String).toLowerCase()}', prefixIcon: const Icon(Icons.search), isDense: true),
              onChanged: (v) {
                _typing?.cancel();
                _typing = Timer(const Duration(milliseconds: 350), () => setState(() => _query = v.trim()));
              },
            ),
          ),
          if (session.can('write')) ...[
            const SizedBox(width: 8),
            IconButton.filled(tooltip: 'Add ${(def['label'] as String).toLowerCase()}', icon: const Icon(Icons.add), onPressed: () async { if (await open(context, RecordForm(resource: widget.resource, preset: widget.filter)) && mounted) setState(() => _version++); }),
          ],
        ]),
      ),
      Expanded(
        child: Loader(
          key: ValueKey(_version),
          path: 'r/${widget.resource}?$query',
          builder: (context, data, reload) {
            final items = ((data as Json)['items'] as List).cast<Json>(), total = data['total'] as int;
            return RefreshIndicator(
              onRefresh: reload,
              child: ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.all(16), children: [
                if (items.isEmpty) EmptyNote(_query.isEmpty ? 'No ${(def['plural'] as String).toLowerCase()} yet' : 'Nothing matches that search', body: _query.isEmpty ? def['empty'] as String : null),
                for (final r in items)
                  Panel(
                    onTap: () async {
                      await open(context, RecordScreen(resource: widget.resource, id: r['id'] as String));
                      await reload();
                    },
                    children: [
                      Row(children: [Expanded(child: Text(titleOf(widget.resource, def, r), style: Theme.of(context).textTheme.titleSmall)), if (def['board'] != null && r[def['board']] != null) StatusTag('${r[def['board']]}')]),
                      for (final f in columns) if (showValue(f, r, session.currency) != '—') Muted('${f['label']}: ${showValue(f, r, session.currency)}'),
                    ],
                  ),
                if (total > items.length) TextButton(onPressed: _limit >= 200 ? null : () => setState(() => _limit = (_limit * 2).clamp(0, 200)), child: Text(_limit >= 200 ? 'Search to find the other ${total - items.length}' : 'Show more of $total')),
              ]),
            );
          },
        ),
      ),
    ]);
  }

  int _version = 0;
}

String titleOf(String resource, Json def, Json row) => resource == 'orders' ? '${(row['product'] as Json?)?['name'] ?? 'Order'}' : '${row[def['title']] ?? 'Untitled'}';
const _links = {'contacts': 'contactId', 'companies': 'companyId', 'deals': 'dealId', 'campaigns': 'campaignId'};

class RecordScreen extends StatelessWidget {
  const RecordScreen({super.key, required this.resource, required this.id});
  final String resource, id;
  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context), def = session.resource(resource), write = session.can('write');
    return LoadedPage(
      title: def['label'] as String,
      path: 'r/$resource/$id',
      children: (context, data, reload) {
        final row = (data as Json)['record'] as Json, activities = (data['activities'] as List?)?.cast<Json>() ?? const <Json>[], link = _links[resource];
        return [
          Text(titleOf(resource, def, row), style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 12),
          if (write)
            Wrap(spacing: 8, children: [
              FilledButton(onPressed: () async { if (await open(context, RecordForm(resource: resource, record: row))) await reload(); }, child: const Text('Edit')),
              if (resource == 'content') ..._review(context, session, row, reload),
              if (resource == 'templates')
                OutlinedButton(
                  onPressed: () async {
                    final text = row['body'] as String? ?? '', values = <String, String>{};
                    for (final name in placeholders(text)) {
                      final value = await askText(context, 'What goes in "$name"? Leave it empty to fill it in later.', action: 'Next', lines: 1);
                      if (value == null || !context.mounted) return;
                      values[name] = value;
                    }
                    final made = await attempt(context, () => session.api.post('r/content', {'title': row['name'], 'body': fillPlaceholders(text, values), 'platform': row['platform']}));
                    if (made is Map && context.mounted) await open(context, RecordScreen(resource: 'content', id: made['id'] as String));
                  },
                  child: const Text('Start a draft'),
                ),
              if (_public(row) != null) OutlinedButton(onPressed: () => openWeb(context, _public(row)!), child: const Text('Open the page')),
              OutlinedButton(
                onPressed: () async {
                  if (!await confirm(context, 'Delete ${titleOf(resource, def, row)}?', 'This cannot be undone.', 'Delete') || !context.mounted) return;
                  if (await attempt(context, () => session.api.send('DELETE', 'r/$resource/$id')) != null && context.mounted) Navigator.pop(context);
                },
                child: const Text('Delete'),
              ),
            ]),
          const SizedBox(height: 12),
          Panel(children: [for (final f in (def['fields'] as List).cast<Json>()) if (showValue(f, row, session.currency) != '—') Padding(padding: const EdgeInsets.only(bottom: 12), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(f['label'] as String, style: Theme.of(context).textTheme.labelMedium), SelectableText(showValue(f, row, session.currency))]))]),
          if (data['progress'] != null)
            Panel(title: 'Progress', children: [
              Text((data['progress'] as Json)['value'] == null ? 'Nothing has been measured for this KPI yet.' : '${number((data['progress'] as Json)['value'] as num)} of ${number(row['kpiTarget'] as num)}, ${(data['progress'] as Json)['percent']}%'),
            ]),
          if (resource == 'content') Loader(path: 'content/$id', loading: const SizedBox.shrink(), builder: (context, data, _) {
            final reviews = ((data as Json)['reviews'] as List).cast<Json>();
            return reviews.isEmpty ? const SizedBox.shrink() : Panel(title: 'Approval history', children: [for (final r in reviews) ListTile(contentPadding: EdgeInsets.zero, title: Text('${humanize(r['action'] as String)}, version ${r['version']}'), subtitle: Text([r['note'], ago(r['createdAt'] as String)].whereType<String>().join('\n')))]);
          }),
          if (data['revisions'] != null)
            Panel(title: 'Earlier versions', children: [
              if ((data['revisions'] as List).isEmpty) const Muted('No changes yet.'),
              for (final r in (data['revisions'] as List).cast<Json>())
                ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  expandedCrossAxisAlignment: CrossAxisAlignment.start,
                  title: Text('Until ${ago(r['createdAt'] as String)}'),
                  subtitle: Text('Changed by ${r['by']}'),
                  children: [
                    Text('${(r['data'] as Json)[def['title']] ?? ''}'),
                    if ((r['data'] as Json)['body'] != null) Text('${(r['data'] as Json)['body']}'),
                    if (write) TextButton(onPressed: () async { if (await attempt(context, () => session.api.post('r/$resource/$id', {'action': 'restore', 'revisionId': r['id']}), done: 'Restored') != null) await reload(); }, child: const Text('Restore')),
                  ],
                ),
            ]),
          if (link != null)
            Panel(
              title: 'History',
              trailing: write
                  ? TextButton(
                      onPressed: () async {
                        final note = await askText(context, 'What happened?');
                        if (note == null || note.isEmpty || !context.mounted) return;
                        if (await attempt(context, () => session.api.post('r/activities', {'type': 'note', 'body': note, 'occurredAt': DateTime.now().toUtc().toIso8601String(), link: id})) != null) await reload();
                      },
                      child: const Text('Add note'),
                    )
                  : null,
              children: [if (activities.isEmpty) const Muted('Nothing logged yet.'), for (final a in activities) ListTile(contentPadding: EdgeInsets.zero, title: Text(a['body'] as String), subtitle: Text('${humanize(a['type'] as String)}, ${ago(a['occurredAt'] as String)}'))],
            ),
        ];
      },
    );
  }

  String? _public(Json row) => row['published'] != true || row['slug'] == null
      ? null
      : switch (resource) { 'landing-pages' => '/c/${row['slug']}', 'knowledge' => '/docs/${row['slug']}', _ => null };

  List<Widget> _review(BuildContext context, Session session, Json row, Future<void> Function() reload) {
    Widget step(String action, String label) => OutlinedButton(
          onPressed: () async {
            if (await attempt(context, () => session.api.post('content/$id', {'action': action, if (action == 'approve') 'version': row['version']})) != null) await reload();
          },
          child: Text(label),
        );
    return switch (row['status']) {
      'draft' || 'changes_requested' => [step('submit', 'Send for review')],
      'in_review' when session.can('approve') => [step('approve', 'Approve'), step('request_changes', 'Request changes')],
      _ => const [],
    };
  }
}
