import 'package:flutter/material.dart';

import 'api.dart';
import 'format.dart';
import 'session.dart';
import 'widgets.dart';

/// Turns a stored value into what the form shows. Bools stay bools; everything else is text.
Object fieldInput(Json field, Object? value) {
  final type = field['type'] as String;
  if (type == 'bool') return (value ?? field['default'] ?? false) == true;
  if (value == null) {
    final fallback = field['default'];
    return fallback == null || type == 'money' || fallback is List ? '' : '$fallback';
  }
  return switch (type) {
    'money' => ((value as num) % 100 == 0 ? (value / 100).toStringAsFixed(0) : (value / 100).toStringAsFixed(2)),
    'date' => '$value'.substring(0, 10),
    'tags' => (value as List).join(', '),
    _ => '$value',
  };
}

/// What an empty box means depends on the field, so callers skip [unset] entries.
const unset = Object();

/// Turns form text into what the API expects.
Object? fieldPayload(Json field, Object input) {
  if (input is bool) return input;
  final text = '$input'.trim();
  switch (field['type']) {
    case 'tags':
      return text.split(',').map((t) => t.trim()).where((t) => t.isNotEmpty).toList();
    case 'money':
      return ((double.tryParse(text.replaceAll(',', '')) ?? 0) * 100).round();
  }
  if (text.isEmpty) return field['required'] == true ? '' : (field['default'] != null ? unset : null);
  return field['type'] == 'number' ? int.tryParse(text) ?? text : text;
}

/// A create or edit form built from the server's own definition of the resource.
class RecordForm extends StatefulWidget {
  const RecordForm({super.key, required this.resource, this.record, this.preset = const {}});
  final String resource;
  final Json? record;
  final Json preset;
  @override
  State<RecordForm> createState() => _RecordFormState();
}

class _RecordFormState extends State<RecordForm> {
  final _form = GlobalKey<FormState>();
  final Map<String, Object> _start = {};
  final Map<String, Object> _values = {};
  final Map<String, TextEditingController> _text = {};
  bool _busy = false;
  late final Json _def;
  late final List<Json> _fields;
  bool _ready = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_ready) return;
    _ready = true;
    _def = SessionScope.read(context).resource(widget.resource);
    _fields = (_def['fields'] as List).cast<Json>().where((f) => f['readOnly'] != true).toList();
    for (final f in _fields) {
      final name = f['name'] as String;
      _start[name] = fieldInput(f, widget.record?[name] ?? widget.preset[name]);
      _values[name] = _start[name]!;
      if (!const ['bool', 'select', 'relation', 'date'].contains(f['type'])) _text[name] = TextEditingController(text: '${_start[name]}');
    }
  }

  @override
  void dispose() {
    for (final c in _text.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    _text.forEach((name, c) => _values[name] = c.text);
    final body = <String, dynamic>{};
    for (final f in _fields) {
      final name = f['name'] as String;
      // Edits send only what changed, so two people do not undo each other's work.
      if (widget.record != null && _values[name] == _start[name]) continue;
      final value = fieldPayload(f, _values[name]!);
      if (!identical(value, unset)) body[name] = value;
    }
    setState(() => _busy = true);
    final api = SessionScope.read(context).api;
    final id = widget.record?['id'];
    final saved = await attempt(context, () => api.send(id == null ? 'POST' : 'PATCH', id == null ? 'r/${widget.resource}' : 'r/${widget.resource}/$id', body: body));
    if (!mounted) return;
    setState(() => _busy = false);
    if (saved != null) Navigator.pop(context, saved);
  }

  Widget _control(Json f) {
    final name = f['name'] as String, type = f['type'] as String;
    final required = f['required'] == true;
    final label = required ? '${f['label']} *' : f['label'] as String;
    switch (type) {
      case 'bool':
        return SwitchListTile(contentPadding: EdgeInsets.zero, title: Text(label), subtitle: f['help'] == null ? null : Text(f['help'] as String), value: _values[name] == true, onChanged: (v) => setState(() => _values[name] = v));
      case 'select':
        final optional = f['default'] == null && !required;
        return Choice(label: label, value: '${_values[name]}', options: {if (optional) '': 'Not set', for (final o in f['options'] as List) '$o': humanize('$o')}, onChanged: (v) => setState(() => _values[name] = v));
      case 'relation':
        return RelationChoice(label: label, resource: (f['relation'] as Json)['resource'] as String, titleField: (f['relation'] as Json)['label'] as String, value: '${_values[name]}', onChanged: (v) => setState(() => _values[name] = v));
      case 'date':
        return FormField<String>(
          validator: (_) => required && '${_values[name]}'.isEmpty ? 'Choose a date' : null,
          builder: (state) => InkWell(
            onTap: () async {
              final picked = await showDatePicker(context: context, initialDate: DateTime.tryParse('${_values[name]}') ?? DateTime.now(), firstDate: DateTime(2000), lastDate: DateTime(2100));
              if (picked != null) setState(() => _values[name] = '${picked.year}-${two(picked.month)}-${two(picked.day)}');
            },
            child: InputDecorator(
              decoration: InputDecoration(labelText: label, helperText: f['help'] as String?, errorText: state.errorText, suffixIcon: '${_values[name]}'.isEmpty || required ? const Icon(Icons.calendar_today, size: 18) : IconButton(tooltip: 'Clear date', icon: const Icon(Icons.close, size: 18), onPressed: () => setState(() => _values[name] = ''))),
              isEmpty: '${_values[name]}'.isEmpty,
              child: '${_values[name]}'.isEmpty ? null : Text(dateOnly('${_values[name]}T00:00:00Z')),
            ),
          ),
        );
    }
    return TextFormField(
      controller: _text[name],
      maxLines: type == 'long' ? null : 1,
      minLines: type == 'long' ? 3 : 1,
      keyboardType: switch (type) { 'number' => TextInputType.number, 'money' => const TextInputType.numberWithOptions(decimal: true), 'email' => TextInputType.emailAddress, 'url' => TextInputType.url, 'long' => TextInputType.multiline, _ => TextInputType.text },
      decoration: InputDecoration(labelText: label, helperText: f['help'] as String? ?? (type == 'tags' ? 'Separate with commas' : null), helperMaxLines: 3),
      validator: (v) {
        final text = (v ?? '').trim();
        if (text.isEmpty) return required ? 'This is needed' : null;
        if ((type == 'number' || type == 'money') && double.tryParse(text.replaceAll(',', '')) == null) return 'Enter a number';
        return null;
      },
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(widget.record == null ? 'Add ${(_def['label'] as String).toLowerCase()}' : 'Edit ${(_def['label'] as String).toLowerCase()}')),
        body: Form(
          key: _form,
          // Not a lazy list: a required field that has scrolled away must still be checked on Save.
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
              for (final f in _fields) Padding(padding: const EdgeInsets.only(bottom: 16), child: _control(f)),
              BusyButton(label: 'Save', busy: _busy, onPressed: _save),
            ]),
          ),
        ),
      );
}

/// Picks a linked record. The list comes from the same workspace-scoped endpoint as its own screen.
class RelationChoice extends StatelessWidget {
  const RelationChoice({super.key, required this.label, required this.resource, required this.titleField, required this.value, required this.onChanged});
  final String label, resource, titleField, value;
  final ValueChanged<String> onChanged;
  @override
  Widget build(BuildContext context) {
    final members = resource == 'members';
    return Loader(
      path: members ? 'members' : 'r/$resource?limit=200',
      loading: InputDecorator(decoration: InputDecoration(labelText: label), child: const Text('Loading…')),
      builder: (context, data, _) {
        final items = ((data as Json)[members ? 'members' : 'items'] as List).cast<Json>();
        return Choice(label: label, value: value, options: {'': 'None', for (final i in items) '${i[members ? 'userId' : 'id']}': '${i[titleField]}'}, onChanged: onChanged);
      },
    );
  }
}
