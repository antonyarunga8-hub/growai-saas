import 'package:flutter/material.dart';

/// The GrowAI symbol, drawn as in assets/brand/shapes.json. A test compares the two.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 32, this.color});
  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) => CustomPaint(
      size: Size.square(size),
      painter: BrandMarkPainter(color ?? _violet(context)));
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
          child: CustomPaint(
            size: Size(height * BrandLogoPainter.width / 49, height),
            painter: BrandLogoPainter(
                _violet(context), Theme.of(context).colorScheme.onSurface),
          ),
        ),
      );
}

Color _violet(BuildContext context) =>
    Theme.of(context).brightness == Brightness.dark
        ? const Color(0xFFA78BFA)
        : const Color(0xFF7C3AED);

class BrandMarkPainter extends CustomPainter {
  const BrandMarkPainter(this.color);
  final Color color;
  static const stroke = 9.0,
      start = Offset(35.29, 12.27),
      dot = Offset(46.94, 18.7),
      dotRadius = 5.6;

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
    canvas.drawPath(
        Path()
          ..moveTo(start.dx, start.dy)
          ..arcToPoint(const Offset(52, 32),
              radius: const Radius.circular(20),
              largeArc: true,
              clockwise: false)
          ..lineTo(32, 32),
        line);
    canvas.drawCircle(dot, dotRadius, Paint()..color = color);
  }

  @override
  bool shouldRepaint(BrandMarkPainter old) => old.color != color;
}

class BrandLogoPainter extends CustomPainter {
  const BrandLogoPainter(this.mark, this.name);
  final Color mark, name;
  static const width = 216;

  /// The name as outlines, from assets/brand/shapes.json.
  static const wordmark =
      'M81.49 47.9Q77.65 47.9 74.72 46.07Q71.78 44.25 70.14 40.78Q68.5 37.31 68.5 32.28Q68.5 28.63 69.45 25.65Q70.39 22.67 72.27 20.54Q74.14 18.41 76.91 17.26Q79.68 16.1 83.38 16.1Q86.25 16.1 88.51 16.82Q90.77 17.54 92.37 18.88Q93.96 20.22 94.79 22.04Q95.63 23.87 95.63 26.13L89.34 27.56Q89.3 25.53 88.49 24.24Q87.68 22.94 86.29 22.27Q84.91 21.6 83.1 21.6Q80.79 21.6 79.06 22.73Q77.33 23.87 76.4 26.18Q75.48 28.49 75.48 32Q75.48 34.63 76.01 36.62Q76.54 38.61 77.58 39.9Q78.62 41.2 80.1 41.84Q81.58 42.49 83.47 42.49Q85.46 42.49 86.92 41.8Q88.37 41.1 89.18 39.74Q89.99 38.38 90.08 36.39L84.58 36.39L84.58 31.58L96.41 31.58L96.41 37.13L96.41 47.25L91.74 47.25L91.88 39.21L91.19 39.21Q90.68 42.03 89.46 43.97Q88.23 45.91 86.27 46.9Q84.3 47.9 81.49 47.9ZM101.54 47.25L101.54 35.1L101.54 22.99L107.18 22.99L107.09 32L107.78 32Q108.1 28.58 108.98 26.48Q109.86 24.38 111.34 23.4Q112.82 22.43 114.9 22.43Q115.45 22.43 116.1 22.55Q116.75 22.67 117.48 22.9L117.16 30.11Q116.33 29.69 115.47 29.5Q114.62 29.32 113.93 29.32Q112.22 29.32 110.99 30.2Q109.77 31.08 109.07 32.76Q108.38 34.45 108.2 36.9L108.2 47.25ZM131.86 47.9Q128.3 47.9 125.55 46.46Q122.8 45.03 121.25 42.19Q119.7 39.35 119.7 35.1Q119.7 30.75 121.27 27.93Q122.85 25.11 125.62 23.73Q128.39 22.34 131.86 22.34Q135.46 22.34 138.21 23.77Q140.96 25.21 142.51 28.03Q144.06 30.84 144.06 35.14Q144.06 39.49 142.46 42.33Q140.87 45.17 138.1 46.53Q135.32 47.9 131.86 47.9ZM132.04 42.95Q133.75 42.95 134.93 42.1Q136.11 41.24 136.73 39.56Q137.36 37.87 137.36 35.51Q137.36 32.97 136.71 31.21Q136.06 29.46 134.79 28.51Q133.52 27.56 131.72 27.56Q130.01 27.56 128.83 28.4Q127.65 29.23 127.03 30.91Q126.4 32.6 126.4 35Q126.4 38.84 127.88 40.9Q129.36 42.95 132.04 42.95ZM152.14 47.25L146.14 22.99L153.11 22.99L156.49 41.84L157.09 41.84L161.02 22.99L168.73 22.99L172.66 41.84L173.26 41.84L176.73 22.99L183.43 22.99L177.42 47.25L168.46 47.25L164.99 29.09L164.44 29.09L161.02 47.25ZM182.78 47.25L193.18 16.75L202.47 16.75L212.87 47.25L205.66 47.25L198.08 22.11L197.57 22.11L189.95 47.25ZM188.51 41.33L188.51 36.71L208.01 36.71L208.01 41.33ZM216.75 47.25L216.75 16.75L223.5 16.75L223.5 47.25Z';
  static final _name = outline(wordmark);

  @override
  void paint(Canvas canvas, Size size) {
    canvas.save();
    BrandMarkPainter(mark).paint(canvas, Size.square(size.height));
    canvas.restore();
    canvas.scale(size.height / 49);
    canvas.translate(-7.5, -7.5);
    canvas.drawPath(_name, Paint()..color = name);
  }

  @override
  bool shouldRepaint(BrandLogoPainter old) =>
      old.mark != mark || old.name != name;
}

/// Reads the absolute commands that the drawing uses. Anything else is an error, not a wrong shape.
Path outline(String data) {
  final path = Path();
  var x = 0.0, y = 0.0;
  for (final part in RegExp(r'([A-Za-z])([^A-Za-z]*)').allMatches(data)) {
    final n = RegExp(r'-?\d*\.?\d+')
        .allMatches(part[2]!)
        .map((m) => double.parse(m[0]!))
        .toList();
    final size =
        const {'M': 2, 'L': 2, 'H': 1, 'V': 1, 'Q': 4, 'C': 6, 'Z': 0}[part[1]];
    if (size == null || n.length != size)
      throw FormatException('Unexpected path part', part[0]);
    switch (part[1]) {
      case 'M':
        path.moveTo(n[0], n[1]);
      case 'L':
        path.lineTo(n[0], n[1]);
      case 'H':
        path.lineTo(n[0], y);
      case 'V':
        path.lineTo(x, n[0]);
      case 'Q':
        path.quadraticBezierTo(n[0], n[1], n[2], n[3]);
      case 'C':
        path.cubicTo(n[0], n[1], n[2], n[3], n[4], n[5]);
      case 'Z':
        path.close();
    }
    if (part[1] == 'H') {
      x = n[0];
    } else if (part[1] == 'V') {
      y = n[0];
    } else if (n.isNotEmpty) {
      x = n[n.length - 2];
      y = n.last;
    }
  }
  return path;
}
