import 'dart:convert';
import 'package:http/http.dart' as http;

class ApiService {
  static const String baseUrl = 'http://localhost:3000/api';

  static Future<Map<String, dynamic>> generateCaption({
    required String niche,
    required String tone,
    required String platform,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/captions'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'niche': niche, 'tone': tone, 'platform': platform}),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'error': e.toString()};
    }
  }

  static Future<Map<String, dynamic>> generateIdeas({
    required String niche,
    required String platform,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/ideas'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'niche': niche, 'platform': platform}),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'error': e.toString()};
    }
  }

  static Future<Map<String, dynamic>> generateGrowthStrategy({
    required String niche,
    required String platform,
    required String followerCount,
    required String goal,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/growth'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'niche': niche,
          'platform': platform,
          'followerCount': followerCount,
          'goal': goal,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'error': e.toString()};
    }
  }

  static Future<Map<String, dynamic>> schedulePost({
    required String content,
    required String platform,
    required String scheduledAt,
    String? hashtags,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/scheduler'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'content': content,
          'platform': platform,
          'scheduledAt': scheduledAt,
          'hashtags': hashtags,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'error': e.toString()};
    }
  }

  static Future<Map<String, dynamic>> generateReplyTemplates({
    required String scenario,
    required String platform,
  }) async {
    try {
      final response = await http.post(
        Uri.parse('$baseUrl/replies'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'scenario': scenario, 'platform': platform}),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'error': e.toString()};
    }
  }
}
