import 'package:flutter/material.dart';

/// The GrowAI symbol, drawn as in assets/brand/shapes.json. A test compares the two.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 32, this.color});
  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: BrandMarkPainter(color ?? _violet(context)));
}

/// The official logo: symbol and name. Screen readers hear "GrowAI" once.
class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key, this.height = 32});
  final double height;

  @override
  Widget build(BuildContext context) => Semantics(
        label: 'GrowAI',
        image: true,
        child: ExcludeSemantics(
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            BrandMark(size: height),
            SizedBox(width: height * 12 / 49),
            Image.asset('brand/wordmark.png', height: height, color: Theme.of(context).colorScheme.onSurface),
          ]),
        ),
      );
}

Color _violet(BuildContext context) => Theme.of(context).brightness == Brightness.dark ? const Color(0xFFA78BFA) : const Color(0xFF7C3AED);

class BrandMarkPainter extends CustomPainter {
  const BrandMarkPainter(this.color);
  final Color color;
  static const stroke = 9.0, start = Offset(35.29, 12.27), dot = Offset(46.94, 18.7), dotRadius = 5.6;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 49);
    canvas.translate(-7.5, -7.5);
    final line = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(Path()..moveTo(start.dx, start.dy)..arcToPoint(const Offset(52, 32), radius: const Radius.circular(20), largeArc: true, clockwise: false)..lineTo(32, 32), line);
    canvas.drawCircle(dot, dotRadius, Paint()..color = color);
  }

  @override
  bool shouldRepaint(BrandMarkPainter old) => old.color != color;
}
