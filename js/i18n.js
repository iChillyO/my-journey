/* ============================================
 * i18n Module - My Journey
 * Internationalization & RTL Support
 * Offline-first, zero external libraries
 * ============================================ */

(function(root) {
  'use strict';

  const STORAGE_KEY = 'mj_locale';
  const STORAGE_KEY_ALT = 'mj_language';

  const EN = {
    "nav.dashboard": "Dashboard",
    "nav.braindump": "Brain Dump",
    "nav.goals": "Goals",
    "nav.tasks": "Tasks",
    "nav.calendar": "Calendar",
    "nav.progress": "Progress",
    "nav.journal": "Journal",
    "nav.reminders": "Reminders",
    "nav.search": "Search",
    "nav.settings": "Settings",
    "nav.logout": "Log Out",
    "nav.saved_device": "Saved on this device",
    "nav.syncing": "Syncing...",
    "nav.syncing_changes": "Syncing your changes...",
    "nav.sync_online": "Online and synchronized",
    "nav.sync_offline": "Offline - changes saved locally",
    "nav.sync_error": "Sync error - click to retry",
    "nav.collapse_menu": "Collapse or expand sidebar menu",
    "nav.open_menu": "Open navigation menu",
    "nav.open_search": "Open search",
    "nav.todays_reminders": "Today's reminders and alerts",
    "onboarding.app_title": "My Journey",
    "onboarding.welcome_lead": "Notes, tasks, habits and goals in one private place. Works offline, no account needed.",
    "onboarding.get_started": "Get started",
    "onboarding.have_account": "I already have an account",
    "onboarding.signin_title": "Sign in",
    "onboarding.signin_lead": "Back up and sync across devices. Notes already on this device stay here.",
    "onboarding.email_placeholder": "Email address",
    "onboarding.password_placeholder": "Password",
    "onboarding.signin_btn": "Sign in",
    "onboarding.create_account_link": "Create an account",
    "onboarding.back": "Back",
    "onboarding.signup_title": "Create an account",
    "onboarding.signup_lead": "Optional. An account is only used to back up and sync. Your name stays on this device.",
    "onboarding.create_password_placeholder": "Create a password",
    "onboarding.signup_btn": "Create account",
    "onboarding.continue_local": "Continue on this device",
    "onboarding.back_to_signin": "Back to sign in",
    "onboarding.name_title": "What should we call you?",
    "onboarding.name_lead": "Stored on this device only. You can skip this.",
    "onboarding.name_placeholder": "Name",
    "onboarding.continue": "Continue",
    "onboarding.skip": "Skip",
    "onboarding.focus_title": "What do you want to focus on?",
    "onboarding.focus_lead": "Choose up to three. This only orders a checklist on your dashboard.",
    "onboarding.focus_tasks": "Tasks",
    "onboarding.focus_habits": "Habits",
    "onboarding.focus_goals": "Goals",
    "onboarding.focus_journal": "Journal",
    "onboarding.focus_braindump": "Brain Dump",
    "onboarding.focus_limit": "Pick up to 3 focus areas",
    "onboarding.selected": "Selected",
    "onboarding.theme_title": "Choose a theme",
    "onboarding.theme_lead": "System follows this device. You can change it later in Settings.",
    "onboarding.theme_light": "Light",
    "onboarding.theme_dark": "Dark",
    "onboarding.theme_system": "System",
    "logout.title": "Log out",
    "logout.cancel_label": "Cancel log out",
    "logout.desc": "Choose whether content stored on this device stays here. Removing it does not delete your account on the server.",
    "logout.keep_btn": "Keep data on this device",
    "logout.remove_btn": "Remove data from this device",
    "logout.unsynced_title": "Unsynced changes",
    "logout.unsynced_desc": "Changes have not synced yet. If you log out now they stay on this device but will not reach your account.",
    "logout.unsynced_warning": "{count} changes have not synced yet. If you log out now they stay on this device but will not reach your account.",
    "logout.unsynced_warning_singular": "1 change has not synced yet. If you log out now they stay on this device but will not reach your account.",
    "logout.stay_signed_in": "Stay signed in",
    "logout.logout_anyway": "Log out anyway",
    "logout.syncing_changes": "Syncing your changes...",
    "settings.title": "Settings",
    "settings.close_dialog": "Close dialog",
    "settings.tab_appearance": "Appearance",
    "settings.tab_notes": "Notes",
    "settings.tab_ai": "AI & Writing",
    "settings.tab_plan": "Plan & Credits",
    "settings.tab_notifications": "Notifications",
    "settings.tab_privacy": "Privacy & Security",
    "settings.tab_sync": "Sync",
    "settings.tab_backup": "Data & Backup",
    "settings.tab_accessibility": "Accessibility",
    "settings.tab_about": "About",
    "settings.appearance_desc": "Customize the look, typography, theme, and layout density of your workspace.",
    "settings.theme_label": "Theme",
    "settings.theme_light": "Light",
    "settings.theme_dark": "Dark",
    "settings.theme_system": "System Default",
    "settings.accent_label": "Accent Color",
    "settings.typography_label": "Typography",
    "settings.font_size_label": "Font Size",
    "settings.layout_density_label": "Layout Density",
    "settings.density_comfortable": "Comfortable",
    "settings.density_compact": "Compact",
    "settings.language_label": "Language",
    "settings.lang_en": "English",
    "settings.lang_ar": "العربية (Arabic)",
    "settings.sync_desc": "Notes, tasks, habits, and goals stay on this device. An account is optional and is only used to back up and sync across devices.",
    "settings.sync_free_desc": "You are on the Free plan on this device. Every core feature works offline with no account.",
    "settings.sync_signin_btn": "Sign in",
    "settings.sync_now_btn": "Sync now",
    "settings.sync_signout_btn": "Sign out",
    "settings.about_title": "About My Journey",
    "settings.about_desc": "App details, version information, help center, and support.",
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.delete": "Delete",
    "common.edit": "Edit",
    "common.close": "Close",
    "common.back": "Back",
    "common.done": "Done",
    "common.dismiss": "Dismiss",
    "common.all": "All",
    "common.view": "View",
    "common.loading": "Loading...",
    "common.export_csv": "Export CSV",
    "common.general": "General",
    "common.category": "Category",
    "common.notes": "Notes",
    "common.title": "Title",
    "common.description": "Description",
    "common.confirm_title": "Are you sure?",
    "common.confirm_desc": "This action cannot be undone.",
    "settings.save_btn": "Save Settings",
    "settings.saved_status": "Settings saved",
    "settings.unsaved_status": "Unsaved changes",
    "settings.app_direction_label": "App Layout Direction",
    "settings.direction_ltr": "Left-to-Right (LTR)",
    "settings.direction_rtl": "Right-to-Left (RTL)",
    "settings.auto_detect_dir": "Auto-Detect Text Direction",
    "dashboard.title": "Dashboard",
    "dashboard.greeting_morning": "Good morning",
    "dashboard.greeting_afternoon": "Good afternoon",
    "dashboard.greeting_evening": "Good evening",
    "dashboard.total_goals": "Total Goals",
    "dashboard.pending_tasks": "Pending Tasks",
    "dashboard.current_streak": "Current Streak",
    "dashboard.journal_this_month": "Journal Entries This Month",
    "dashboard.upcoming_tasks": "Upcoming Tasks",
    "dashboard.add_task": "Add Task",
    "dashboard.no_upcoming_tasks": "No upcoming tasks.",
    "dashboard.active_goals": "Active Goals",
    "dashboard.add_goal": "Add Goal",
    "dashboard.no_active_goals": "No active goals.",
    "dashboard.recent_thoughts": "Recent Thoughts",
    "dashboard.no_recent_thoughts": "No recent thoughts.",
    "dashboard.from_your_past": "From Your Past",
    "dashboard.rediscover_reflections": "Rediscover past reflections",
    "dashboard.no_past_notes": "No past notes to resurface yet.",
    "dashboard.past_notes_hint": "As you write notes and journal entries, memories from weeks and months ago will appear here.",
    "dashboard.open_note": "Open Note",
    "dashboard.getting_started": "Getting started",
    "dashboard.backup_sync_card_title": "Back up and sync across devices",
    "dashboard.backup_sync_card_desc": "You have notes saved on this device. An account is optional and only backs them up. My Journey stays free and works offline.",
    "dashboard.action_add_task": "Add a task",
    "dashboard.action_add_habit": "Add a habit",
    "dashboard.action_add_goal": "Add a goal",
    "dashboard.action_write_entry": "Write an entry",
    "dashboard.action_capture_thought": "Capture a thought",
    "dashboard.milestone_1_year": "1 Year Ago",
    "dashboard.milestone_2_years": "2 Years Ago",
    "dashboard.milestone_6_months": "6 Months Ago",
    "dashboard.milestone_3_months": "3 Months Ago",
    "dashboard.milestone_2_months": "2 Months Ago",
    "dashboard.milestone_1_month": "1 Month Ago",
    "dashboard.milestone_2_weeks": "2 Weeks Ago",
    "dashboard.milestone_1_week": "1 Week Ago",
    "dashboard.milestone_years_ago": "~{count} Years Ago",
    "dashboard.milestone_year_ago": "~1 Year Ago",
    "dashboard.milestone_months_ago": "~{count} Months Ago",
    "dashboard.milestone_month_ago": "~1 Month Ago",
    "dashboard.milestone_weeks_ago": "~{count} Weeks Ago",
    "dashboard.milestone_week_ago": "~1 Week Ago",
    "dashboard.milestone_days_ago": "{count} Days Ago",
    "dashboard.milestone_day_ago": "1 Day Ago",
    "tasks.title": "Tasks",
    "tasks.add_task": "Add Task",
    "tasks.new_task": "New Task",
    "tasks.edit_task": "Edit Task",
    "tasks.task_title_placeholder": "Task Title",
    "tasks.description_placeholder": "Description",
    "tasks.category_placeholder": "Category",
    "tasks.due_date": "Due Date",
    "tasks.priority_low": "Low Priority",
    "tasks.priority_medium": "Medium Priority",
    "tasks.priority_high": "High Priority",
    "tasks.filter_all": "All",
    "tasks.filter_todo": "To Do",
    "tasks.filter_inprogress": "In Progress",
    "tasks.filter_done": "Done",
    "tasks.sort_due": "Sort by Due Date",
    "tasks.sort_priority": "Sort by Priority",
    "tasks.sort_created": "Sort by Created",
    "tasks.no_tasks_found": "No tasks found.",
    "tasks.title_required": "Title required",
    "tasks.task_created": "Task created",
    "tasks.task_updated": "Task updated",
    "tasks.save_task": "Save Task",
    "tasks.export_csv": "Export CSV",
    "tasks.overdue": "Overdue",
    "tasks.due_today": "Due Today",
    "goals.title": "Goals",
    "goals.add_goal": "Add Goal",
    "goals.new_goal": "New Goal",
    "goals.edit_goal": "Edit Goal",
    "goals.goal_title_placeholder": "What do you want to accomplish?",
    "goals.description_placeholder": "Description",
    "goals.category_placeholder": "Category",
    "goals.deadline": "Target Deadline",
    "goals.status_active": "Active",
    "goals.status_completed": "Completed",
    "goals.status_paused": "Paused",
    "goals.pitfalls_label": "Project Pitfalls (What NOT to do)",
    "goals.pitfalls_placeholder": "List the traps, distractions, and anti-goals you need to avoid to make this successful.",
    "goals.guardrails": "Project Guardrails",
    "goals.milestones": "Milestones",
    "goals.add_milestone": "Add Milestone",
    "goals.milestone_placeholder": "Milestone",
    "goals.no_goals_found": "No goals found.",
    "goals.save_goal": "Save Goal",
    "goals.ai_action_planner": "AI Action Planner",
    "goals.progress": "Progress",
    "goals.days_left": "{days} days left",
    "goals.day_left": "1 day left",
    "goals.overdue": "Overdue",
    "goals.due_today": "Due today",
    "goals.title_required": "Title required",
    "goals.pitfalls_required": "Project Pitfalls (Guardrails) are required",
    "goals.goal_created": "Goal created",
    "goals.goal_updated": "Goal updated",
    "goals.share_challenge": "Invite a friend to this goal",
    "braindump.title": "Brain Dump",
    "braindump.subtitle": "Unload your spontaneous ideas, chaotic thoughts, and loose reminders here.",
    "braindump.add_thought": "Add Thought",
    "braindump.close_form": "Close",
    "braindump.all_notes": "All Notes",
    "braindump.new_folder": "New Folder",
    "braindump.rename_folder": "Rename Folder",
    "braindump.delete_folder": "Delete Folder",
    "braindump.folder_name_placeholder": "Folder name",
    "braindump.thought_title_placeholder": "Title (optional)",
    "braindump.thought_content_placeholder": "What's on your mind?",
    "braindump.save_thought": "Save Thought",
    "braindump.filter_all": "All",
    "braindump.filter_pinned": "Pinned",
    "braindump.filter_archived": "Archived",
    "braindump.view_grid": "Grid",
    "braindump.view_list": "List",
    "braindump.no_thoughts_found": "No thoughts found.",
    "braindump.pinned": "Pinned",
    "braindump.pin": "Pin",
    "braindump.unpin": "Unpin",
    "braindump.archive": "Archive",
    "braindump.unarchive": "Unarchive",
    "braindump.share_card": "Share as card",
    "braindump.thought_saved": "Thought saved!",
    "braindump.note_updated": "Note updated!",
    "braindump.note_empty": "Note cannot be empty",
    "braindump.untitled_note": "Untitled Note",
    "braindump.general_folder": "General",
    "braindump.ai_assistant": "AI Assistant:",
    "braindump.fix_grammar": "Fix Grammar",
    "braindump.refine_voice": "Refine Voice",
    "braindump.summarize": "Summarize",
    "braindump.extract_tasks": "Extract Tasks",
    "calendar.title": "Calendar",
    "calendar.previous_month": "Previous month",
    "calendar.next_month": "Next month",
    "calendar.events_for_date": "Events for {date}",
    "calendar.add_event": "Add Event",
    "calendar.event_title_placeholder": "Event Title",
    "calendar.event_notes_placeholder": "Notes",
    "calendar.type_event": "Event",
    "calendar.type_deadline": "Deadline",
    "calendar.type_reminder": "Reminder",
    "calendar.cancel": "Cancel",
    "calendar.save_event": "Save Event",
    "calendar.no_events": "No events for this day.",
    "calendar.title_required": "Title required",
    "calendar.event_saved": "Event saved",
    "calendar.day_mon": "Mon",
    "calendar.day_tue": "Tue",
    "calendar.day_wed": "Wed",
    "calendar.day_thu": "Thu",
    "calendar.day_fri": "Fri",
    "calendar.day_sat": "Sat",
    "calendar.day_sun": "Sun",
    "progress.title": "Progress",
    "progress.add_habit": "Add Habit",
    "progress.habit_name_placeholder": "Habit Name",
    "progress.total_habits": "Total Habits",
    "progress.best_streak": "Best Streak",
    "progress.completion_7_days": "Completion (7 days)",
    "progress.habit_tracker": "Habit Tracker",
    "progress.no_habits_tracked": "No habits tracked.",
    "progress.name_required": "Name required",
    "progress.habit_added": "Habit added",
    "progress.streak_count": "{count}-day streak",
    "progress.streak_count_single": "1-day streak",
    "progress.trend_insights_title": "Habit & Goal Trend Insights",
    "progress.trend_insights_desc": "Explains computed metrics with practical next steps",
    "progress.generate_insights": "Generate Insights",
    "journal.title": "Journal",
    "journal.new_entry": "New Entry",
    "journal.edit_entry": "Edit Entry",
    "journal.entry_title_placeholder": "Title",
    "journal.feeling_label": "How are you feeling?",
    "journal.mood_great": "Great",
    "journal.mood_good": "Good",
    "journal.mood_okay": "Okay",
    "journal.mood_bad": "Bad",
    "journal.mood_awful": "Awful",
    "journal.content_placeholder": "Write your thoughts...",
    "journal.tags_placeholder": "Tags (comma separated)",
    "journal.save_entry": "Save Entry",
    "journal.export_csv": "Export CSV",
    "journal.no_entries_yet": "No journal entries yet.",
    "journal.title_and_content_required": "Title and content required",
    "journal.entry_saved": "Entry saved",
    "journal.entry_updated": "Entry updated",
    "search.modal_title": "Universal Search",
    "search.placeholder": "Search notes, habits, goals, projects, tasks...",
    "search.no_results": "No results found.",
    "search.filter_all": "All",
    "search.filter_notes": "Notes",
    "search.filter_habits": "Habits",
    "search.filter_goals": "Goals",
    "search.filter_tasks": "Tasks",
    "search.filter_journal": "Journal",
    "search.filter_calendar": "Calendar",
    "reminders.modal_title": "Today's Reminders & Alerts",
    "reminders.all_caught_up": "All Caught Up",
    "reminders.no_reminders": "No pending habit reminders, overdue tasks, or urgent goal deadlines for today.",
    "reminders.habits_pending": "Habits Pending Today",
    "reminders.tasks_due": "Tasks Due & Overdue",
    "reminders.goals_due": "Goal Deadlines",
    "reminders.log_done": "Log Done",
    "reminders.complete": "Complete",
    "reminders.open_goal": "Open Goal",
    "quill.bold": "Bold",
    "quill.italic": "Italic",
    "quill.underline": "Underline",
    "quill.strike": "Strikethrough",
    "quill.background": "Background color",
    "quill.bullet": "Bullet list",
    "quill.clean": "Clear formatting",
    "quill.ai_assist": "AI assist, improve selection",
    "quill.voice_dictate": "Voice dictation"
};

  const AR = {
    "nav.dashboard": "لوحة التحكم",
    "nav.braindump": "تفريغ الأفكار",
    "nav.goals": "الأهداف",
    "nav.tasks": "المهام",
    "nav.calendar": "التقويم",
    "nav.progress": "التقدم",
    "nav.journal": "اليوميات",
    "nav.reminders": "التنبيهات",
    "nav.search": "البحث",
    "nav.settings": "الإعدادات",
    "nav.logout": "تسجيل الخروج",
    "nav.saved_device": "محفوظ على هذا الجهاز",
    "nav.syncing": "جارٍ المزامنة...",
    "nav.syncing_changes": "جارٍ مزامنة تغييراتك...",
    "nav.sync_online": "متصل ومُتزامن",
    "nav.sync_offline": "غير متصل - التغييرات محفوظة محلياً",
    "nav.sync_error": "خطأ في المزامنة - انقر لإعادة المحاولة",
    "nav.collapse_menu": "طي القائمة الجانبية أو توسيعها",
    "nav.open_menu": "فتح قائمة التنقل",
    "nav.open_search": "فتح البحث",
    "nav.todays_reminders": "تنبيهات وإشعارات اليوم",
    "onboarding.app_title": "رحلتي",
    "onboarding.welcome_lead": "الملاحظات والمهام والعادات والأهداف في مكان واحد خاص بك. يعمل دون اتصال بالإنترنت، دون الحاجة إلى حساب.",
    "onboarding.get_started": "البدء",
    "onboarding.have_account": "لدي حساب بالفعل",
    "onboarding.signin_title": "تسجيل الدخول",
    "onboarding.signin_lead": "النسخ الاحتياطي والمزامنة عبر الأجهزة. الملاحظات الموجودة على هذا الجهاز تبقى هنا.",
    "onboarding.email_placeholder": "البريد الإلكتروني",
    "onboarding.password_placeholder": "كلمة المرور",
    "onboarding.signin_btn": "تسجيل الدخول",
    "onboarding.create_account_link": "إنشاء حساب",
    "onboarding.back": "رجوع",
    "onboarding.signup_title": "إنشاء حساب",
    "onboarding.signup_lead": "اختياري. يُستخدم الحساب فقط للنسخ الاحتياطي والمزامنة. يبقى اسمك على هذا الجهاز فقط.",
    "onboarding.create_password_placeholder": "إنشاء كلمة مرور",
    "onboarding.signup_btn": "إنشاء حساب",
    "onboarding.continue_local": "المتابعة على هذا الجهاز",
    "onboarding.back_to_signin": "الرجوع لتسجيل الدخول",
    "onboarding.name_title": "ماذا تحب أن نناديك؟",
    "onboarding.name_lead": "يُحفظ على هذا الجهاز فقط. يمكنك تخطي هذه الخطوة.",
    "onboarding.name_placeholder": "الاسم",
    "onboarding.continue": "متابعة",
    "onboarding.skip": "تخطي",
    "onboarding.focus_title": "على ماذا ترغب في التركيز؟",
    "onboarding.focus_lead": "اختر ما يصل إلى ثلاثة. هذا يرتّب فقط قائمة المتابعة في لوحة التحكم الخاصة بك.",
    "onboarding.focus_tasks": "المهام",
    "onboarding.focus_habits": "العادات",
    "onboarding.focus_goals": "الأهداف",
    "onboarding.focus_journal": "اليوميات",
    "onboarding.focus_braindump": "تفريغ الأفكار",
    "onboarding.focus_limit": "اختر ما يصل إلى 3 مجالات تركيز",
    "onboarding.selected": "تم التحديد",
    "onboarding.theme_title": "اختر المظهر",
    "onboarding.theme_lead": "خيار النظام يتبع إعدادات هذا الجهاز. يمكنك تغييره لاحقاً في الإعدادات.",
    "onboarding.theme_light": "فاتح",
    "onboarding.theme_dark": "داكن",
    "onboarding.theme_system": "تلقائي (حسب النظام)",
    "logout.title": "تسجيل الخروج",
    "logout.cancel_label": "إلغاء تسجيل الخروج",
    "logout.desc": "اختر ما إذا كان المحتوى المحفوظ على هذا الجهاز سيبقى هنا. إزالته من هذا الجهاز لا تحذف حسابك على الخادم.",
    "logout.keep_btn": "الاحتفاظ بالبيانات على هذا الجهاز",
    "logout.remove_btn": "إزالة البيانات من هذا الجهاز",
    "logout.unsynced_title": "تغييرات غير متزامنة",
    "logout.unsynced_desc": "لم تتم مزامنة التغييرات بعد. إذا قمت بتسجيل الخروج الآن فستبقى على هذا الجهاز ولن تصل إلى حسابك.",
    "logout.unsynced_warning": "هناك {count} من التغييرات لم تتم مزامنتها بعد. إذا قمت بتسجيل الخروج الآن فستبقى على هذا الجهاز ولن تصل إلى حسابك.",
    "logout.unsynced_warning_singular": "توجد عملية تغيير واحدة لم تتم مزامنتها بعد. إذا قمت بتسجيل الخروج الآن فستبقى على هذا الجهاز ولن تصل إلى حسابك.",
    "logout.stay_signed_in": "البقاء مسجلاً",
    "logout.logout_anyway": "تسجيل الخروج على أي حال",
    "logout.syncing_changes": "جارٍ مزامنة تغييراتك...",
    "settings.title": "الإعدادات",
    "settings.close_dialog": "إغلاق النافذة",
    "settings.tab_appearance": "المظهر",
    "settings.tab_notes": "الملاحظات",
    "settings.tab_ai": "الذكاء الاصطناعي والكتابة",
    "settings.tab_plan": "الخطة والرصيد",
    "settings.tab_notifications": "الإشعارات",
    "settings.tab_privacy": "الخصوصية والأمان",
    "settings.tab_sync": "المزامنة",
    "settings.tab_backup": "البيانات والنسخ الاحتياطي",
    "settings.tab_accessibility": "إمكانية الوصول",
    "settings.tab_about": "حول التطبيق",
    "settings.appearance_desc": "تخصيص المظهر والخط ونمط الألوان وكثافة واجهة العمل.",
    "settings.theme_label": "السمة",
    "settings.theme_light": "فاتح",
    "settings.theme_dark": "داكن",
    "settings.theme_system": "تلقائي (حسب النظام)",
    "settings.accent_label": "لون التمييز",
    "settings.typography_label": "نوع الخط",
    "settings.font_size_label": "حجم الخط",
    "settings.layout_density_label": "كثافة العرض",
    "settings.density_comfortable": "مريح",
    "settings.density_compact": "مدمج",
    "settings.language_label": "اللغة",
    "settings.lang_en": "English",
    "settings.lang_ar": "العربية (Arabic)",
    "settings.sync_desc": "الملاحظات والمهام والعادات والأهداف تبقى على هذا الجهاز. الحساب اختياري ويُستخدم فقط للنسخ الاحتياطي والمزامنة عبر الأجهزة.",
    "settings.sync_free_desc": "أنت تستخدم الخطة المجانية على هذا الجهاز. كل الميزات الأساسية تعمل دون اتصال ودون الحاجة لحساب.",
    "settings.sync_signin_btn": "تسجيل الدخول",
    "settings.sync_now_btn": "مزامنة الآن",
    "settings.sync_signout_btn": "تسجيل الخروج",
    "settings.about_title": "حول رحلتي",
    "settings.about_desc": "تفاصيل التطبيق ومعلومات الإصدار ومركز المساعدة والدعم.",
    "common.save": "حفظ",
    "common.cancel": "إلغاء",
    "common.delete": "حذف",
    "common.edit": "تعديل",
    "common.close": "إغلاق",
    "common.back": "رجوع",
    "common.done": "تم",
    "common.dismiss": "تجاهل",
    "common.all": "الكل",
    "common.view": "عرض",
    "common.loading": "جارٍ التحميل...",
    "common.export_csv": "تصدير CSV",
    "common.general": "عام",
    "common.category": "التصنيف",
    "common.notes": "الملاحظات",
    "common.title": "العنوان",
    "common.description": "الوصف",
    "common.confirm_title": "هل أنت متأكد؟",
    "common.confirm_desc": "لا يمكن التراجع عن هذا الإجراء بعد تنفيذه.",
    "settings.save_btn": "حفظ الإعدادات",
    "settings.saved_status": "تم حفظ الإعدادات",
    "settings.unsaved_status": "تغييرات غير محفوظة",
    "settings.app_direction_label": "اتجاه واجهة التطبيق",
    "settings.direction_ltr": "من اليسار إلى اليمين (LTR)",
    "settings.direction_rtl": "من اليمين إلى اليسار (RTL)",
    "settings.auto_detect_dir": "الكشف التلقائي عن اتجاه النص",
    "dashboard.title": "لوحة التحكم",
    "dashboard.greeting_morning": "صباح الخير",
    "dashboard.greeting_afternoon": "مساء الخير",
    "dashboard.greeting_evening": "مساء الخير",
    "dashboard.total_goals": "إجمالي الأهداف",
    "dashboard.pending_tasks": "المهام المعلقة",
    "dashboard.current_streak": "سلسلة الإنجاز الحالية",
    "dashboard.journal_this_month": "تدوينات هذا الشهر",
    "dashboard.upcoming_tasks": "المهام القادمة",
    "dashboard.add_task": "إضافة مهمة",
    "dashboard.no_upcoming_tasks": "لا توجد مهام قادمة.",
    "dashboard.active_goals": "الأهداف النشطة",
    "dashboard.add_goal": "إضافة هدف",
    "dashboard.no_active_goals": "لا توجد أهداف نشطة.",
    "dashboard.recent_thoughts": "الأفكار الأخيرة",
    "dashboard.no_recent_thoughts": "لا توجد أفكار حديثة.",
    "dashboard.from_your_past": "من ذكرياتك السابقة",
    "dashboard.rediscover_reflections": "استرجع خواطرك وذكرياتك السابقة",
    "dashboard.no_past_notes": "لا توجد ملاحظات سابقة لعرضها بعد.",
    "dashboard.past_notes_hint": "مع كتابتك للملاحظات واليوميات، ستظهر هنا ذكرياتك من الأسابيع والشهور السابقة.",
    "dashboard.open_note": "فتح الملاحظة",
    "dashboard.getting_started": "البدء في الاستخدام",
    "dashboard.backup_sync_card_title": "النسخ الاحتياطي والمزامنة عبر الأجهزة",
    "dashboard.backup_sync_card_desc": "لديك ملاحظات محفوظة على هذا الجهاز. الحساب اختياري ويُستخدم فقط للنسخ الاحتياطي. يبقى تطبيق رحلتي مجانياً ويعمل دون اتصال.",
    "dashboard.action_add_task": "إضافة مهمة",
    "dashboard.action_add_habit": "إضافة عادة",
    "dashboard.action_add_goal": "إضافة هدف",
    "dashboard.action_write_entry": "كتابة تدوينة",
    "dashboard.action_capture_thought": "تسجيل فكرة",
    "dashboard.milestone_1_year": "منذ سنة واحدة",
    "dashboard.milestone_2_years": "منذ سنتين",
    "dashboard.milestone_6_months": "منذ 6 أشهر",
    "dashboard.milestone_3_months": "منذ 3 أشهر",
    "dashboard.milestone_2_months": "منذ شهرين",
    "dashboard.milestone_1_month": "منذ شهر واحد",
    "dashboard.milestone_2_weeks": "منذ أسبوعين",
    "dashboard.milestone_1_week": "منذ أسبوع واحد",
    "dashboard.milestone_years_ago": "منذ قرابة {count} سنوات",
    "dashboard.milestone_year_ago": "منذ قرابة سنة",
    "dashboard.milestone_months_ago": "منذ قرابة {count} أشهر",
    "dashboard.milestone_month_ago": "منذ قرابة شهر",
    "dashboard.milestone_weeks_ago": "منذ قرابة {count} أسابيع",
    "dashboard.milestone_week_ago": "منذ قرابة أسبوع",
    "dashboard.milestone_days_ago": "منذ {count} أيام",
    "dashboard.milestone_day_ago": "منذ يوم واحد",
    "tasks.title": "المهام",
    "tasks.add_task": "إضافة مهمة",
    "tasks.new_task": "مهمة جديدة",
    "tasks.edit_task": "تعديل المهمة",
    "tasks.task_title_placeholder": "عنوان المهمة",
    "tasks.description_placeholder": "الوصف",
    "tasks.category_placeholder": "التصنيف",
    "tasks.due_date": "تاريخ الاستحقاق",
    "tasks.priority_low": "أولوية منخفضة",
    "tasks.priority_medium": "أولوية متوسطة",
    "tasks.priority_high": "أولوية مرتفعة",
    "tasks.filter_all": "الكل",
    "tasks.filter_todo": "قيد الانتظار",
    "tasks.filter_inprogress": "قيد التنفيذ",
    "tasks.filter_done": "مكتملة",
    "tasks.sort_due": "ترتيب حسب تاريخ الاستحقاق",
    "tasks.sort_priority": "ترتيب حسب الأولوية",
    "tasks.sort_created": "ترتيب حسب تاريخ الإنشاء",
    "tasks.no_tasks_found": "لم يتم العثور على أي مهام.",
    "tasks.title_required": "العنوان مطلوب",
    "tasks.task_created": "تم إنشاء المهمة بنجاح",
    "tasks.task_updated": "تم تحديث المهمة بنجاح",
    "tasks.save_task": "حفظ المهمة",
    "tasks.export_csv": "تصدير CSV",
    "tasks.overdue": "متأخرة",
    "tasks.due_today": "تستحق اليوم",
    "goals.title": "الأهداف",
    "goals.add_goal": "إضافة هدف",
    "goals.new_goal": "هدف جديد",
    "goals.edit_goal": "تعديل الهدف",
    "goals.goal_title_placeholder": "ما الذي ترغب في تحقيقه؟",
    "goals.description_placeholder": "الوصف",
    "goals.category_placeholder": "التصنيف",
    "goals.deadline": "الموعد النهائي المستهدف",
    "goals.status_active": "نشط",
    "goals.status_completed": "مكتمل",
    "goals.status_paused": "متوقف مؤقتاً",
    "goals.pitfalls_label": "مخاطر المشروع (ما يجب تجنبه)",
    "goals.pitfalls_placeholder": "اذكر العقبات والمشتتات والأمور الواجب تجنبها لضمان النجاح.",
    "goals.guardrails": "ضوابط المشروع",
    "goals.milestones": "المحطات الرئيسية",
    "goals.add_milestone": "إضافة محطة",
    "goals.milestone_placeholder": "المحطة الرئيسية",
    "goals.no_goals_found": "لم يتم العثور على أي أهداف.",
    "goals.save_goal": "حفظ الهدف",
    "goals.ai_action_planner": "مخطط العمل الذكي",
    "goals.progress": "نسبة الإنجاز",
    "goals.days_left": "متبقي {days} أيام",
    "goals.day_left": "متبقي يوم واحد",
    "goals.overdue": "متأخر",
    "goals.due_today": "يستحق اليوم",
    "goals.title_required": "عنوان الهدف مطلوب",
    "goals.pitfalls_required": "ضوابط ومخاطر المشروع مطلوبة",
    "goals.goal_created": "تم إنشاء الهدف بنجاح",
    "goals.goal_updated": "تم تحديث الهدف بنجاح",
    "goals.share_challenge": "مشاركة هذا التحدي مع صديق",
    "braindump.title": "تفريغ الأفكار",
    "braindump.subtitle": "فرّغ أفكارك التلقائية وخواطرك وتذكيراتك المتنوعة هنا.",
    "braindump.add_thought": "إضافة فكرة",
    "braindump.close_form": "إغلاق",
    "braindump.all_notes": "كل الملاحظات",
    "braindump.new_folder": "مجلد جديد",
    "braindump.rename_folder": "إعادة تسمية المجلد",
    "braindump.delete_folder": "حذف المجلد",
    "braindump.folder_name_placeholder": "اسم المجلد",
    "braindump.thought_title_placeholder": "العنوان (اختياري)",
    "braindump.thought_content_placeholder": "ما الذي يدور في ذهنك؟",
    "braindump.save_thought": "حفظ الفكرة",
    "braindump.filter_all": "الكل",
    "braindump.filter_pinned": "المثبتة",
    "braindump.filter_archived": "المؤرشفة",
    "braindump.view_grid": "شبكة",
    "braindump.view_list": "قائمة",
    "braindump.no_thoughts_found": "لم يتم العثور على أي أفكار.",
    "braindump.pinned": "مثبت",
    "braindump.pin": "تثبيت",
    "braindump.unpin": "إلغاء التثبيت",
    "braindump.archive": "أرشفة",
    "braindump.unarchive": "استعادة من الأرشيف",
    "braindump.share_card": "مشاركة كبطاقة",
    "braindump.thought_saved": "تم حفظ الفكرة بنجاح!",
    "braindump.note_updated": "تم تحديث الملاحظة بنجاح!",
    "braindump.note_empty": "لا يمكن أن تكون الملاحظة فارغة",
    "braindump.untitled_note": "ملاحظة بلا عنوان",
    "braindump.general_folder": "عام",
    "braindump.ai_assistant": "المساعد الذكي:",
    "braindump.fix_grammar": "تصحيح القواعد",
    "braindump.refine_voice": "تحسين الصياغة",
    "braindump.summarize": "تلخيص",
    "braindump.extract_tasks": "استخراج المهام",
    "calendar.title": "التقويم",
    "calendar.previous_month": "الشهر السابق",
    "calendar.next_month": "الشهر القادم",
    "calendar.events_for_date": "أحداث يوم {date}",
    "calendar.add_event": "إضافة حدث",
    "calendar.event_title_placeholder": "عنوان الحدث",
    "calendar.event_notes_placeholder": "ملاحظات",
    "calendar.type_event": "حدث",
    "calendar.type_deadline": "موعد نهائي",
    "calendar.type_reminder": "تنبيه",
    "calendar.cancel": "إلغاء",
    "calendar.save_event": "حفظ الحدث",
    "calendar.no_events": "لا توجد أحداث في هذا اليوم.",
    "calendar.title_required": "العنوان مطلوب",
    "calendar.event_saved": "تم حفظ الحدث بنجاح",
    "calendar.day_mon": "الإثنين",
    "calendar.day_tue": "الثلاثاء",
    "calendar.day_wed": "الأربعاء",
    "calendar.day_thu": "الخميس",
    "calendar.day_fri": "الجمعة",
    "calendar.day_sat": "السبت",
    "calendar.day_sun": "الأحد",
    "progress.title": "التقدم",
    "progress.add_habit": "إضافة عادة",
    "progress.habit_name_placeholder": "اسم العادة",
    "progress.total_habits": "إجمالي العادات",
    "progress.best_streak": "أطول سلسلة متتالية",
    "progress.completion_7_days": "الإنجاز (آخر 7 أيام)",
    "progress.habit_tracker": "متتبع العادات",
    "progress.no_habits_tracked": "لا توجد عادات مسجلة بعد.",
    "progress.name_required": "اسم العادة مطلوب",
    "progress.habit_added": "تمت إضافة العادة بنجاح",
    "progress.streak_count": "سلسلة إنجاز {count} أيام",
    "progress.streak_count_single": "سلسلة إنجاز يوم واحد",
    "progress.trend_insights_title": "تحليلات مسار العادات والأهداف",
    "progress.trend_insights_desc": "تحليل المؤشرات المحسوبة مع خطوات عملية تالية",
    "progress.generate_insights": "إنشاء تحليلات",
    "journal.title": "اليوميات",
    "journal.new_entry": "تدوينة جديدة",
    "journal.edit_entry": "تعديل التدوينة",
    "journal.entry_title_placeholder": "العنوان",
    "journal.feeling_label": "كيف تشعر اليوم؟",
    "journal.mood_great": "ممتاز",
    "journal.mood_good": "جيد",
    "journal.mood_okay": "عادي",
    "journal.mood_bad": "سيء",
    "journal.mood_awful": "متعب",
    "journal.content_placeholder": "دوّن أفكارك ومشاعرك...",
    "journal.tags_placeholder": "الوسوم (مفصولة بفاصلة)",
    "journal.save_entry": "حفظ التدوينة",
    "journal.export_csv": "تصدير CSV",
    "journal.no_entries_yet": "لا توجد تدوينات بعد.",
    "journal.title_and_content_required": "العنوان والمحتوى مطلوبان",
    "journal.entry_saved": "تم حفظ التدوينة بنجاح",
    "journal.entry_updated": "تم تحديث التدوينة بنجاح",
    "search.modal_title": "البحث الشامل",
    "search.placeholder": "ابحث في الملاحظات، العادات، الأهداف، المهام...",
    "search.no_results": "لم يتم العثور على نتائج.",
    "search.filter_all": "الكل",
    "search.filter_notes": "الملاحظات",
    "search.filter_habits": "العادات",
    "search.filter_goals": "الأهداف",
    "search.filter_tasks": "المهام",
    "search.filter_journal": "اليوميات",
    "search.filter_calendar": "التقويم",
    "reminders.modal_title": "تنبيهات وإشعارات اليوم",
    "reminders.all_caught_up": "كل شيء مكتمل",
    "reminders.no_reminders": "لا توجد تنبيهات عادات معلقة أو مهام متأخرة أو مواعيد أهداف عاجلة لليوم.",
    "reminders.habits_pending": "العادات المعلقة اليوم",
    "reminders.tasks_due": "المهام المستحقة والمتأخرة",
    "reminders.goals_due": "المواعيد النهائية للأهداف",
    "reminders.log_done": "تسجيل كمنجز",
    "reminders.complete": "إكمال",
    "reminders.open_goal": "فتح الهدف",
    "quill.bold": "عريض",
    "quill.italic": "مائل",
    "quill.underline": "تسطير",
    "quill.strike": "يتوسطه خط",
    "quill.background": "لون التمييز",
    "quill.bullet": "قائمة نقطية",
    "quill.clean": "مسح التنسيق",
    "quill.ai_assist": "المساعد الذكي، تحسين النص المحدد",
    "quill.voice_dictate": "الإملاء الصوتي"
};

  const locales = {
    en: Object.assign({}, EN),
    ar: Object.assign({}, AR)
  };

  let currentLocale = 'en';

  function getStorage() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage;
      }
      if (typeof localStorage !== 'undefined') {
        return localStorage;
      }
    } catch (e) {}
    return null;
  }

  function detectDeviceLanguage() {
    try {
      const nav = (typeof window !== 'undefined' && window.navigator) || (typeof navigator !== 'undefined' && navigator);
      if (nav) {
        const lang = (nav.language || (nav.languages && nav.languages[0]) || '').toLowerCase();
        if (lang.startsWith('ar')) return 'ar';
      }
    } catch (e) {}
    return 'en';
  }

  function getLocale() {
    return currentLocale;
  }

  function getDirection() {
    return currentLocale === 'ar' ? 'rtl' : 'ltr';
  }

  function applyDirectionAndLang(locale) {
    const dir = locale === 'ar' ? 'rtl' : 'ltr';
    try {
      if (typeof document !== 'undefined') {
        if (document.documentElement) {
          document.documentElement.setAttribute('lang', locale);
          document.documentElement.setAttribute('dir', dir);
          if (document.documentElement.classList) {
            document.documentElement.classList.toggle('rtl-layout', dir === 'rtl');
          }
        }
        if (document.body) {
          document.body.setAttribute('lang', locale);
          document.body.setAttribute('dir', dir);
          if (document.body.classList) {
            document.body.classList.toggle('rtl-layout', dir === 'rtl');
          }
        }
      }
    } catch (e) {}
  }

  function t(key, params) {
    if (!key) return '';

    let dict = locales[currentLocale] || locales.en;
    let val = dict[key];

    // Fall back to English if missing in current locale
    if (val === undefined || val === null || val === '') {
      val = locales.en[key];
    }

    // Support nested path fallback if key contains dots and not in flat dictionary
    if (val === undefined || val === null) {
      const parts = String(key).split('.');
      let current = dict;
      for (let i = 0; i < parts.length; i++) {
        if (current && typeof current === 'object' && parts[i] in current) {
          current = current[parts[i]];
        } else {
          current = undefined;
          break;
        }
      }
      if (current !== undefined && typeof current === 'string') {
        val = current;
      } else {
        // Nested lookup in English
        let enCurrent = locales.en;
        for (let i = 0; i < parts.length; i++) {
          if (enCurrent && typeof enCurrent === 'object' && parts[i] in enCurrent) {
            enCurrent = enCurrent[parts[i]];
          } else {
            enCurrent = undefined;
            break;
          }
        }
        if (enCurrent !== undefined && typeof enCurrent === 'string') {
          val = enCurrent;
        }
      }
    }

    if (val === undefined || val === null) {
      return String(key);
    }

    if (params && typeof params === 'object') {
      return String(val).replace(/\{(\w+)\}/g, function(match, paramKey) {
        return paramKey in params ? String(params[paramKey]) : match;
      });
    }

    return String(val);
  }

  function formatNumber(num, options) {
    if (num === null || num === undefined || isNaN(Number(num))) return '';
    try {
      return new Intl.NumberFormat(currentLocale, options).format(Number(num));
    } catch (e) {
      return String(num);
    }
  }

  function formatDate(date, options) {
    if (!date) return '';
    const d = (date instanceof Date) ? date : new Date(date);
    if (isNaN(d.getTime())) return String(date);
    try {
      return new Intl.DateTimeFormat(currentLocale, options).format(d);
    } catch (e) {
      return d.toLocaleDateString();
    }
  }

  function translateDOM(root) {
    if (typeof document === 'undefined') return;
    const scope = root || document;

    // 1. Text elements
    const elements = scope.querySelectorAll('[data-i18n]');
    elements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) {
        const translated = t(key);
        // Only update text content if it actually resolved to something valid
        if (translated) {
          el.textContent = translated;
        }
      }
    });

    // 2. Placeholders
    const placeholders = scope.querySelectorAll('[data-i18n-placeholder]');
    placeholders.forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        el.setAttribute('placeholder', t(key));
      }
    });

    // 3. Titles / tooltips
    const titles = scope.querySelectorAll('[data-i18n-title]');
    titles.forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key) {
        el.setAttribute('title', t(key));
      }
    });

    // 4. Accessible labels
    const ariaLabels = scope.querySelectorAll('[data-i18n-aria-label]');
    ariaLabels.forEach(el => {
      const key = el.getAttribute('data-i18n-aria-label');
      if (key) {
        el.setAttribute('aria-label', t(key));
      }
    });

    // 5. Keep Quill and user content direction automatic
    try {
      const userInputs = scope.querySelectorAll('input[type="text"], input[type="search"], textarea, .ql-editor');
      userInputs.forEach(el => {
        if (!el.getAttribute('dir')) {
          el.setAttribute('dir', 'auto');
        }
      });
    } catch (e) {}
  }

  function setLocale(locale, save) {
    const shouldSave = (save === undefined) ? true : !!save;
    const target = (locale === 'ar') ? 'ar' : 'en';
    currentLocale = target;

    if (shouldSave) {
      const storage = getStorage();
      if (storage) {
        try {
          storage.setItem(STORAGE_KEY, target);
          storage.setItem(STORAGE_KEY_ALT, target);
        } catch (e) {}
      }
    }

    applyDirectionAndLang(target);
    translateDOM();

    // Keep accessibility settings in sync so applySettings() doesn't reset dir
    try {
      const storage = getStorage();
      if (storage) {
        const savedAccess = storage.getItem('mj_accessibility_settings');
        let parsed = savedAccess ? JSON.parse(savedAccess) : {};
        parsed.textDirection = target === 'ar' ? 'rtl' : 'ltr';
        storage.setItem('mj_accessibility_settings', JSON.stringify(parsed));
      }
    } catch (e) {}

    // Refresh active view dynamically so templates re-render in the chosen language
    if (typeof window !== 'undefined') {
      if (window.App && typeof window.App.refreshActive === 'function') {
        try { window.App.refreshActive(); } catch (e) {}
      } else if (window.Dashboard && typeof window.Dashboard.render === 'function') {
        try { window.Dashboard.render(); } catch (e) {}
      }
      if (window.Reminders && typeof window.Reminders.renderModalContent === 'function') {
        try { window.Reminders.renderModalContent(); } catch (e) {}
      }
    }

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      try {
        const event = new CustomEvent('myjourney:locale-changed', {
          detail: {
            locale: target,
            dir: getDirection()
          }
        });
        window.dispatchEvent(event);
      } catch (e) {}
    }

    if (typeof window !== 'undefined' && window.lucide && typeof window.lucide.createIcons === 'function') {
      try {
        window.lucide.createIcons();
      } catch (e) {}
    }

    return target;
  }

  function init() {
    let chosen = null;
    const storage = getStorage();
    if (storage) {
      try {
        chosen = storage.getItem(STORAGE_KEY) || storage.getItem(STORAGE_KEY_ALT);
      } catch (e) {}
    }

    if (!chosen || (chosen !== 'ar' && chosen !== 'en')) {
      chosen = detectDeviceLanguage();
    }

    setLocale(chosen, false);
    return chosen;
  }

  // Self-initialize early if running in browser
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    try {
      init();
    } catch (e) {}
  }

  const I18n = {
    init,
    getLocale,
    getDirection,
    setLocale,
    t,
    formatNumber,
    formatDate,
    translateDOM,
    detectDeviceLanguage,
    locales
  };

  if (typeof root !== 'undefined') {
    root.I18n = I18n;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = I18n;
  }

  return I18n;
})(typeof globalThis !== 'undefined' ? globalThis : this);
