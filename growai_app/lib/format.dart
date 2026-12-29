const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const _days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

String humanize(String value) {
  final text = value.replaceAll('_', ' ').replaceAllMapped(RegExp('([a-z])([A-Z])'), (m) => '${m[1]} ${m[2]}').toLowerCase();
  return text.isEmpty ? text : text[0].toUpperCase() + text.substring(1);
}

final _placeholder = RegExp(r'\{\{\s*([^{}\n]{1,40}?)\s*\}\}');

/// The names between double braces in a template, each once.
Set<String> placeholders(String text) => {for (final m in _placeholder.allMatches(text)) m[1]!};

/// Names without a value stay as they are, so nothing goes missing unseen.
String fillPlaceholders(String text, Map<String, String> values) =>
    text.replaceAllMapped(_placeholder, (m) => (values[m[1]] ?? '').trim().isEmpty ? m[0]! : values[m[1]]!.trim());

const _statusNames = {'needs_manual': 'Ready to post', 'pending_approval': 'Awaiting approval'};
String statusName(String value) => _statusNames[value] ?? humanize(value);

String number(num? value) {
  if (value == null) return '—';
  if (value.abs() >= 1000000) return '${(value / 1000000).toStringAsFixed(1)}M';
  if (value.abs() >= 10000) return '${(value / 1000).toStringAsFixed(1)}K';
  final parts = (value % 1 == 0 ? value.toStringAsFixed(0) : value.toStringAsFixed(1)).split('.');
  final whole = parts[0].replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+$)'), (m) => '${m[1]},');
  return parts.length > 1 ? '$whole.${parts[1]}' : whole;
}

String money(num cents, String currency) => '$currency ${(cents / 100).toStringAsFixed(cents % 100 == 0 ? 0 : 2).replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(\.|$))'), (m) => '${m[1]},')}';

/// Dates without a time are stored as midnight UTC and must not shift with the phone's time zone.
String dateOnly(String? iso) {
  if (iso == null) return '—';
  final d = DateTime.parse(iso).toUtc();
  return '${d.day} ${_months[d.month - 1]} ${d.year}';
}

String two(int n) => n.toString().padLeft(2, '0');
String dayLabel(DateTime d) => '${_days[d.weekday - 1]} ${d.day} ${_months[d.month - 1]}';
String moment(String iso) {
  final d = DateTime.parse(iso).toLocal();
  return '${dayLabel(d)}, ${two(d.hour)}:${two(d.minute)}';
}

String ago(String iso) {
  final s = DateTime.now().difference(DateTime.parse(iso)).inSeconds;
  if (s < 60) return 'just now';
  if (s < 3600) return '${s ~/ 60} min ago';
  if (s < 86400) return '${s ~/ 3600} h ago';
  return '${s ~/ 86400} d ago';
}
