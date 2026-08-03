import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import 'captions_screen.dart';
import 'ideas_screen.dart';
import 'growth_screen.dart';
import 'scheduler_screen.dart';
import 'replies_screen.dart';
import 'bio_screen.dart';
import 'analytics_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  int _currentIndex = 0;

  final List<Widget> _screens = [
    const DashboardHomeTab(),
    const CaptionsScreen(),
    const GrowthScreen(),
    const SchedulerScreen(),
    const BioScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(
        index: _currentIndex,
        children: _screens,
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (index) => setState(() => _currentIndex = index),
        backgroundColor: AppColors.cardBg,
        selectedItemColor: AppColors.primaryLight,
        unselectedItemColor: AppColors.textMuted,
        type: BottomNavigationBarType.fixed,
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.dashboard_rounded), label: 'Overview'),
          BottomNavigationBarItem(icon: Icon(Icons.auto_awesome_rounded), label: 'Captions'),
          BottomNavigationBarItem(icon: Icon(Icons.trending_up_rounded), label: 'Growth'),
          BottomNavigationBarItem(icon: Icon(Icons.calendar_month_rounded), label: 'Scheduler'),
          BottomNavigationBarItem(icon: Icon(Icons.link_rounded), label: 'Bio Page'),
        ],
      ),
    );
  }
}

class DashboardHomeTab extends StatelessWidget {
  const DashboardHomeTab({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: AppColors.violet,
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(Icons.bolt, color: Colors.white, size: 18),
            ),
            const SizedBox(width: 10),
            const Text('GrowAI'),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.bar_chart_rounded, color: AppColors.textSecondary),
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AnalyticsScreen())),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAlignment.start,
          children: [
            const Text(
              'Welcome back 👋',
              style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 4),
            const Text(
              "Here's what's happening with your content.",
              style: TextStyle(color: AppColors.textSecondary),
            ),
            const SizedBox(height: 20),

            // Statistics Row
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: const [
                  _StatCard(title: 'Captions', value: '24', icon: Icons.auto_awesome, color: AppColors.violet),
                  _StatCard(title: 'Ideas', value: '15', icon: Icons.lightbulb_outline, color: AppColors.amber),
                  _StatCard(title: 'Growth', value: '3', icon: Icons.trending_up, color: AppColors.rose),
                  _StatCard(title: 'Scheduled', value: '8', icon: Icons.calendar_month, color: AppColors.cyan),
                  _StatCard(title: 'Replies', value: '12', icon: Icons.chat_bubble_outline, color: AppColors.pink),
                ],
              ),
            ),

            const SizedBox(height: 24),
            const Text(
              'Quick Actions',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppColors.textPrimary),
            ),
            const SizedBox(height: 12),

            // Quick Actions Grid
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              crossAxisSpacing: 12,
              mainAxisSpacing: 12,
              childAspectRatio: 1.25,
              children: [
                _ActionCard(
                  title: 'Captions',
                  desc: 'Generate viral captions',
                  icon: Icons.auto_awesome,
                  color: AppColors.violet,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CaptionsScreen())),
                ),
                _ActionCard(
                  title: 'Content Ideas',
                  desc: '10 viral ideas instantly',
                  icon: Icons.lightbulb_outline,
                  color: AppColors.amber,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const IdeasScreen())),
                ),
                _ActionCard(
                  title: 'Growth Strategy',
                  desc: 'Personalized AI growth plan',
                  icon: Icons.trending_up,
                  color: AppColors.rose,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const GrowthScreen())),
                ),
                _ActionCard(
                  title: 'Schedule Posts',
                  desc: 'Plan across platforms',
                  icon: Icons.calendar_month,
                  color: AppColors.cyan,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SchedulerScreen())),
                ),
                _ActionCard(
                  title: 'Reply Templates',
                  desc: 'AI engagement replies',
                  icon: Icons.chat_bubble_outline,
                  color: AppColors.pink,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const RepliesScreen())),
                ),
                _ActionCard(
                  title: 'Bio Page',
                  desc: 'Monetize your traffic',
                  icon: Icons.link_rounded,
                  color: AppColors.emerald,
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const BioScreen())),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _StatCard extends StatelessWidget {
  final String title;
  final String value;
  final IconData icon;
  final Color color;

  const _StatCard({required this.title, required this.value, required this.icon, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 110,
      margin: const EdgeInsets.only(right: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.cardBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAlignment.start,
        children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(height: 8),
          Text(value, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppColors.textPrimary)),
          const SizedBox(height: 2),
          Text(title, style: const TextStyle(fontSize: 12, color: AppColors.textSecondary)),
        ],
      ),
    );
  }
}

class _ActionCard extends StatelessWidget {
  final String title;
  final String desc;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  const _ActionCard({
    required this.title,
    required this.desc,
    required this.icon,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppColors.cardBg,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppColors.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: color.withOpacity(0.15),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(icon, color: color, size: 20),
            ),
            const Spacer(),
            Text(title, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: AppColors.textPrimary)),
            const SizedBox(height: 2),
            Text(desc, style: const TextStyle(fontSize: 11, color: AppColors.textSecondary), maxLines: 1, overflow: TextOverflow.ellipsis),
          ],
        ),
      ),
    );
  }
}
