import 'dart:convert';
import 'dart:async';
import 'package:http/http.dart' as http;
import '../models/caption_model.dart';
import '../models/idea_model.dart';
import '../models/growth_strategy_model.dart';
import '../models/scheduled_post_model.dart';
import '../models/reply_template_model.dart';
import '../models/bio_page_model.dart';

class ApiException implements Exception {
  final String message;
  ApiException(this.message);

  @override
  String toString() => message;
}

class ApiService {
  static String baseUrl = 'http://localhost:3000/api';
  static const Duration timeoutDuration = Duration(seconds: 20);

  static void setBaseUrl(String url) {
    baseUrl = url;
  }

  static Future<CaptionModel> generateCaption({
    required String niche,
    required String tone,
    required String platform,
  }) async {
    try {
      final response = await http
          .post(
            Uri.parse('$baseUrl/captions'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'niche': niche, 'tone': tone, 'platform': platform}),
          )
          .timeout(timeoutDuration);

      final data = jsonDecode(response.body);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return CaptionModel.fromJson(data);
      } else {
        throw ApiException(data['error']?.toString() ?? 'Failed to generate caption');
      }
    } on TimeoutException {
      throw ApiException('Request timed out. Please check your network connection.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Network error: $e');
    }
  }

  static Future<List<IdeaModel>> generateIdeas({
    required String niche,
    required String platform,
  }) async {
    try {
      final response = await http
          .post(
            Uri.parse('$baseUrl/ideas'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'niche': niche, 'platform': platform}),
          )
          .timeout(timeoutDuration);

      final data = jsonDecode(response.body);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final list = (data['ideas'] as List<dynamic>?) ?? [];
        return list.map((item) => IdeaModel.fromJson(item as Map<String, dynamic>)).toList();
      } else {
        throw ApiException(data['error']?.toString() ?? 'Failed to generate content ideas');
      }
    } on TimeoutException {
      throw ApiException('Request timed out. Please check your network connection.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Network error: $e');
    }
  }

  static Future<GrowthStrategyModel> generateGrowthStrategy({
    required String niche,
    required String platform,
    required String followerCount,
    required String goal,
  }) async {
    try {
      final response = await http
          .post(
            Uri.parse('$baseUrl/growth'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'niche': niche,
              'platform': platform,
              'followerCount': followerCount,
              'goal': goal,
            }),
          )
          .timeout(timeoutDuration);

      final data = jsonDecode(response.body);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return GrowthStrategyModel.fromJson(data);
      } else {
        throw ApiException(data['error']?.toString() ?? 'Failed to generate growth strategy');
      }
    } on TimeoutException {
      throw ApiException('Request timed out. Please check your network connection.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Network error: $e');
    }
  }

  static Future<ScheduledPostModel> schedulePost({
    required String content,
    required String platform,
    required String scheduledAt,
    String? hashtags,
  }) async {
    try {
      final response = await http
          .post(
            Uri.parse('$baseUrl/scheduler'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({
              'content': content,
              'platform': platform,
              'scheduledAt': scheduledAt,
              'hashtags': hashtags,
            }),
          )
          .timeout(timeoutDuration);

      final data = jsonDecode(response.body);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        return ScheduledPostModel.fromJson(data);
      } else {
        throw ApiException(data['error']?.toString() ?? 'Failed to schedule post');
      }
    } on TimeoutException {
      throw ApiException('Request timed out. Please check your network connection.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Network error: $e');
    }
  }

  static Future<List<ReplyTemplateModel>> generateReplyTemplates({
    required String scenario,
    required String platform,
  }) async {
    try {
      final response = await http
          .post(
            Uri.parse('$baseUrl/replies'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode({'scenario': scenario, 'platform': platform}),
          )
          .timeout(timeoutDuration);

      final data = jsonDecode(response.body);
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final list = (data['templates'] as List<dynamic>?) ?? [];
        return list
            .map((item) => ReplyTemplateModel.fromJson(item as Map<String, dynamic>))
            .toList();
      } else {
        throw ApiException(data['error']?.toString() ?? 'Failed to generate reply templates');
      }
    } on TimeoutException {
      throw ApiException('Request timed out. Please check your network connection.');
    } catch (e) {
      if (e is ApiException) rethrow;
      throw ApiException('Network error: $e');
    }
  }
}
