class GrowthMilestone {
  final String target;
  final String timeline;
  final List<String> actions;

  GrowthMilestone({
    required this.target,
    required this.timeline,
    required this.actions,
  });

  factory GrowthMilestone.fromJson(Map<String, dynamic> json) {
    return GrowthMilestone(
      target: json['target']?.toString() ?? '',
      timeline: json['timeline']?.toString() ?? '',
      actions: (json['actions'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          [],
    );
  }

  Map<String, dynamic> toJson() => {
        'target': target,
        'timeline': timeline,
        'actions': actions,
      };
}

class ContentMixItem {
  final String type;
  final int percentage;

  ContentMixItem({required this.type, required this.percentage});

  factory ContentMixItem.fromJson(Map<String, dynamic> json) {
    return ContentMixItem(
      type: json['type']?.toString() ?? '',
      percentage: int.tryParse(json['percentage']?.toString() ?? '0') ?? 0,
    );
  }

  Map<String, dynamic> toJson() => {'type': type, 'percentage': percentage};
}

class ContentStrategy {
  final String postingFrequency;
  final List<String> bestTimes;
  final List<ContentMixItem> contentMix;

  ContentStrategy({
    required this.postingFrequency,
    required this.bestTimes,
    required this.contentMix,
  });

  factory ContentStrategy.fromJson(Map<String, dynamic> json) {
    return ContentStrategy(
      postingFrequency: json['postingFrequency']?.toString() ?? '',
      bestTimes: (json['bestTimes'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          [],
      contentMix: (json['contentMix'] as List<dynamic>?)
              ?.map((e) => ContentMixItem.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }

  Map<String, dynamic> toJson() => {
        'postingFrequency': postingFrequency,
        'bestTimes': bestTimes,
        'contentMix': contentMix.map((e) => e.toJson()).toList(),
      };
}

class HashtagStrategy {
  final List<String> primary;
  final List<String> secondary;
  final List<String> avoid;

  HashtagStrategy({
    required this.primary,
    required this.secondary,
    required this.avoid,
  });

  factory HashtagStrategy.fromJson(Map<String, dynamic> json) {
    return HashtagStrategy(
      primary: (json['primary'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          [],
      secondary: (json['secondary'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          [],
      avoid: (json['avoid'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          [],
    );
  }

  Map<String, dynamic> toJson() => {
        'primary': primary,
        'secondary': secondary,
        'avoid': avoid,
      };
}

class WeeklyTask {
  final String day;
  final String task;

  WeeklyTask({required this.day, required this.task});

  factory WeeklyTask.fromJson(Map<String, dynamic> json) {
    return WeeklyTask(
      day: json['day']?.toString() ?? '',
      task: json['task']?.toString() ?? '',
    );
  }

  Map<String, dynamic> toJson() => {'day': day, 'task': task};
}

class GrowthStrategyModel {
  final List<GrowthMilestone> milestones;
  final ContentStrategy contentStrategy;
  final HashtagStrategy hashtagStrategy;
  final List<String> engagementTips;
  final List<WeeklyTask> weeklyPlan;

  GrowthStrategyModel({
    required this.milestones,
    required this.contentStrategy,
    required this.hashtagStrategy,
    required this.engagementTips,
    required this.weeklyPlan,
  });

  factory GrowthStrategyModel.fromJson(Map<String, dynamic> json) {
    final strategy = json['strategy'] is Map<String, dynamic>
        ? json['strategy'] as Map<String, dynamic>
        : json;

    return GrowthStrategyModel(
      milestones: (strategy['milestones'] as List<dynamic>?)
              ?.map((e) => GrowthMilestone.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      contentStrategy: strategy['contentStrategy'] != null
          ? ContentStrategy.fromJson(strategy['contentStrategy'])
          : ContentStrategy(postingFrequency: '', bestTimes: [], contentMix: []),
      hashtagStrategy: strategy['hashtagStrategy'] != null
          ? HashtagStrategy.fromJson(strategy['hashtagStrategy'])
          : HashtagStrategy(primary: [], secondary: [], avoid: []),
      engagementTips: (strategy['engagementTips'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          [],
      weeklyPlan: (strategy['weeklyPlan'] as List<dynamic>?)
              ?.map((e) => WeeklyTask.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
    );
  }
}
