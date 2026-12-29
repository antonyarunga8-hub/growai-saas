import 'package:flutter_test/flutter_test.dart';
import 'package:growai_app/format.dart';
import 'package:growai_app/forms.dart';
import 'package:growai_app/screens/studio.dart';

void main() {
  test('template placeholders are filled in, and empty ones stay', () {
    const text = 'Hi {{name}}, {{ offer }} ends {{date}}. {{name}}!';
    expect(placeholders(text), {'name', 'offer', 'date'});
    expect(fillPlaceholders(text, {'name': r'Ada $1', 'offer': ' 10% ', 'date': ''}), r'Hi Ada $1, 10% ends {{date}}. Ada $1!');
  });
  test('money survives a round trip through the form', () {
    final field = {'name': 'valueCents', 'type': 'money', 'default': 0};
    expect(fieldInput(field, 125050), '1250.50');
    expect(fieldPayload(field, '1,250.50'), 125050);
    expect(fieldPayload(field, ''), 0);
  });

  test('empty fields clear, fall back or are left out', () {
    expect(fieldPayload({'type': 'text'}, ' '), isNull);
    expect(identical(fieldPayload({'type': 'select', 'default': 'new'}, ''), unset), isTrue);
    expect(fieldPayload({'type': 'tags', 'default': <String>[]}, 'a, b,,'), ['a', 'b']);
    expect(fieldPayload({'type': 'number'}, '12'), 12);
  });

  test('dates without a time stay on their day', () => expect(dateOnly('2026-12-30T00:00:00.000Z'), '30 Dec 2026'));

  test('numbers and names read well', () {
    expect(number(null), '—');
    expect(number(1390), '1,390');
    expect(number(21800), '21.8K');
    expect(money(125000, 'USD'), 'USD 1,250');
    expect(humanize('callToAction'), 'Call to action');
    expect(statusName('needs_manual'), 'Ready to post');
  });

  test('any tool output becomes readable text', () {
    expect(outputText(['#a', '#b']), '#a #b');
    expect(outputText({'hook': 'Hi', 'slides': [{'title': 'One'}, {'title': 'Two'}]}), 'Hook: Hi\nSlides\nTitle: One\n\nTitle: Two');
  });
}
