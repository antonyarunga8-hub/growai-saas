import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:growai_app/brand.dart';

void main() {
  test('the symbol is the one in assets/brand/shapes.json', () {
    final mark =
            (jsonDecode(File('../assets/brand/shapes.json').readAsStringSync())
                as Map)['mark'] as Map,
        dot = mark['dot'] as Map;
    const start = BrandMarkPainter.start;
    expect(mark['ring'], 'M${start.dx} ${start.dy}A20 20 0 1 0 52 32H32');
    expect(mark['stroke'], BrandMarkPainter.stroke);
    expect([
      dot['cx'],
      dot['cy'],
      dot['r']
    ], [
      BrandMarkPainter.dot.dx,
      BrandMarkPainter.dot.dy,
      BrandMarkPainter.dotRadius
    ]);
  });
  test('the name is the one in assets/brand/shapes.json and fills its place',
      () {
    final shapes =
        jsonDecode(File('../assets/brand/shapes.json').readAsStringSync())
            as Map;
    expect(shapes['wordmark'], BrandLogoPainter.wordmark);
    expect((shapes['logoBox'] as List)[2], BrandLogoPainter.width);
    final box = outline(BrandLogoPainter.wordmark).getBounds();
    expect(box.left, closeTo(68.5, 2));
    expect(box.right, closeTo(7.5 + BrandLogoPainter.width, 2));
    expect(box.height, closeTo(30.5, 3));
  });
  testWidgets('the logo is announced once and fits beside the largest text',
      (tester) async {
    for (final theme in [ThemeData.light(), ThemeData.dark()]) {
      await tester.pumpWidget(MaterialApp(
          theme: theme,
          home: const MediaQuery(
              data: MediaQueryData(
                  textScaler: TextScaler.linear(2), size: Size(320, 568)),
              child: Scaffold(body: BrandLogo(height: 36)))));
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('GrowAI'), findsOneWidget);
      expect(tester.takeException(), isNull);
    }
  });
}
