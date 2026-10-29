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
  "quill.voice_dictate": "Voice dictation",
  "settings.font_modern": "Modern (Inter)",
  "settings.font_classic": "Classic (Lora)",
  "settings.font_technical": "Technical (Mono)",
  "settings.font_size_small": "Small (14px)",
  "settings.font_size_normal": "Normal (16px)",
  "settings.font_size_large": "Large (18px)",
  "settings.font_size_xlarge": "Extra Large (20px)",
  "settings.notes_title": "Note-taking Preferences",
  "settings.notes_desc": "Configure defaults for creating, sorting, and organizing your notes.",
  "settings.notes_default_view_label": "Default Note View",
  "settings.notes_view_grid": "Grid View",
  "settings.notes_view_list": "List View",
  "settings.notes_default_sort_label": "Default Sorting",
  "settings.notes_sort_created": "Created Date (Newest first)",
  "settings.notes_sort_edited": "Recently Edited",
  "settings.notes_sort_alpha": "Alphabetical (A - Z)",
  "settings.notes_default_color_label": "Default Note Color",
  "settings.notes_show_preview_title": "Show Content Previews",
  "settings.notes_show_preview_desc": "Display text snippets directly on note cards in the grid",
  "settings.notes_show_timestamps_title": "Card Timestamps",
  "settings.notes_show_timestamps_desc": "Show creation date on individual notes",
  "settings.notes_confirm_delete_title": "Confirm Before Deleting",
  "settings.notes_confirm_delete_desc": "Ask for confirmation before permanently deleting notes",
  "settings.ai_title": "AI Writing Assistant",
  "settings.ai_desc": "Configure AI providers, privacy preferences, and assisted editing behavior.",
  "settings.ai_allowance_title": "Monthly AI Allowance",
  "settings.ai_plan_free": "Free",
  "settings.ai_resets_desc": "Resets on the 1st of each calendar month (UTC)",
  "settings.ai_view_plan_btn": "View Plan Details",
  "settings.ai_style_label": "Correction & Suggestion Style",
  "settings.ai_style_clearer": "Suggest clearer wording & fluency",
  "settings.ai_style_strict": "Strict grammar and spelling only",
  "settings.ai_preserve_voice_title": "Preserve Original Voice",
  "settings.ai_preserve_voice_desc": "Maintain personal slang, idioms, and natural rhythm",
  "settings.ai_auto_metadata_title": "Auto-Generate Titles & Tags",
  "settings.ai_auto_metadata_desc": "Generate relevant tags and titles for new braindump thoughts",
  "settings.ai_remote_processing_title": "Allow Remote AI Processing",
  "settings.ai_remote_processing_desc": "Enable sending text snippets to configured LLM providers",
  "settings.ai_provider_mode_label": "AI Provider Mode",
  "settings.ai_mode_cloud": "Smart Cloud (Vercel Edge - Coming Soon)",
  "settings.ai_mode_local": "Local Only (Basic Grammar - Offline)",
  "settings.ai_mode_byok": "Bring Your Own Key (BYOK)",
  "settings.ai_mode_hint": "Choose how AI features are processed. BYOK allows you to use your own API key for maximum privacy.",
  "settings.ai_byok_provider_label": "API Provider",
  "settings.ai_byok_key_label": "API Key",
  "settings.ai_byok_hint": "Your key is stored locally in your browser. It never touches our servers.",
  "settings.ai_guarantee_title": "Privacy & Data Control Guarantee",
  "settings.ai_guarantee_local": "Local Heuristic Engine: By default, writing tools run entirely in your browser with zero network calls and zero telemetry.",
  "settings.ai_guarantee_byok": "BYOK Cloud Processing: When enabled, text is sent directly from your browser to your selected provider (OpenAI, Groq, Anthropic) under your own API key. No intermediate proxy or log retention.",
  "settings.ai_guarantee_notraining": "Zero Training: Your notes and journal entries are never collected, logged, or used for model training.",
  "settings.ai_purge_keys_btn": "Purge Saved AI Keys",
  "settings.ai_download_audit_btn": "Download Privacy Audit",
  "settings.plan_title": "Plan & AI Credits",
  "settings.plan_desc": "Manage your account entitlement, monthly AI allowances, and subscription benefits.",
  "settings.plan_zero_paywall_title": "Zero Paywalls on Core Productivity",
  "settings.plan_zero_paywall_desc": "Core notes, habits, goals, local backup, and plain data export remain 100% free and unpaywalled forever. Subscriptions only extend cloud AI generation capacity.",
  "settings.plan_current_label": "Current Workspace Plan",
  "settings.plan_free_name": "Free Workspace Plan",
  "settings.plan_free_badge": "Free Plan",
  "settings.plan_plus_badge": "Plus Active",
  "settings.plan_allowance_label": "Monthly AI Allowance",
  "settings.plan_never_blocked": "Never blocked: local AI fallbacks remain available",
  "settings.plan_ref_title": "AI Operation Credits Reference",
  "settings.plan_op_grammar": "Grammar & Spelling",
  "settings.plan_op_voice": "Voice Refinement",
  "settings.plan_op_summarize": "Summarize Content",
  "settings.plan_op_organize": "Brain Dump Organizer",
  "settings.plan_op_goal": "Goal Action Planner",
  "settings.plan_op_insights": "Trend Insights",
  "settings.plan_1_credit": "1 credit",
  "settings.plan_2_credits": "2 credits",
  "settings.plan_upgrade_label": "Upgrade to My Journey Plus",
  "settings.plan_plus_quota": "100 Credits / mo",
  "settings.plan_plus_feat1": "100 monthly AI credits for Writing Assistant, Brain Dump Organizer, and Goal Planner.",
  "settings.plan_plus_feat2": "Advanced themes, custom visual palettes, and formatted progress reports.",
  "settings.plan_plus_feat3": "Annual subscribers receive a monthly AI allowance (100 credits/mo), not an entire year upfront.",
  "settings.plan_plus_feat4": "Subscription expiration never deletes or locks notes; basic export and recovery remain free forever.",
  "settings.plan_restore_btn": "Restore Purchases",
  "settings.plan_billing_footer": "Billing managed securely via Google Play / Supabase.",
  "settings.notifications_title": "Notifications & Reminders",
  "settings.notifications_desc": "Manage reminder alerts, daily digests, and productivity summaries.",
  "settings.notif_desktop_title": "Browser Desktop Notifications",
  "settings.notif_desktop_desc": "Receive reminder popups even when My Journey is in a background tab",
  "settings.notif_test_btn": "Send Test Reminder",
  "settings.notif_enable_btn": "Enable",
  "settings.notif_habits_goals_label": "Habit & Goal Reminders",
  "settings.notif_daily_reflection_title": "Daily Reflection & Habit Reminder",
  "settings.notif_daily_reflection_desc": "Gentle prompt to record your journal and check off habits",
  "settings.notif_due_dates_title": "Task & Goal Due Dates",
  "settings.notif_due_dates_desc": "Notify when tasks or milestones reach their scheduled date",
  "settings.notif_streak_title": "Streak Preservation Alert",
  "settings.notif_streak_desc": "Alert in the evening if your current habit streak hasn't been completed",
  "settings.notif_week_start_label": "Start of the Week",
  "settings.notif_monday": "Monday (Standard)",
  "settings.notif_sunday": "Sunday",
  "settings.notif_week_start_desc": "Sets the first column in the calendar and habit tracking charts.",
  "settings.notif_sound_label": "Reminder Sound",
  "settings.notif_sound_chime": "Soft Chime",
  "settings.notif_sound_tap": "Gentle Tap",
  "settings.notif_sound_mute": "Mute (Silent)",
  "settings.notif_sound_desc": "Audio tone played when reminders trigger.",
  "settings.notif_digest_title": "Weekly Progress Digest",
  "settings.notif_digest_desc": "Show productivity recap with habit completion percentages each week",
  "settings.notif_mobile_push_label": "Mobile Push Notifications (PWA & App Readiness)",
  "settings.notif_pwa_title": "Web Push & Mobile PWA Support",
  "settings.notif_pwa_badge": "Browser-First Active",
  "settings.notif_pwa_desc": "My Journey uses standard Web Notifications. When installed to your phone or desktop home screen as a Progressive Web App, reminders alert natively.",
  "settings.notif_check_readiness_btn": "Check Push Readiness",
  "settings.privacy_title": "Privacy & Security",
  "settings.privacy_desc": "Protect your private journals, thoughts, and local data footprint.",
  "settings.privacy_lock_label": "Screen Privacy Lock",
  "settings.privacy_passcode_title": "Passcode Screen Lock",
  "settings.privacy_passcode_desc": "Require a 4-digit PIN to unmask your workspace (with attempt rate-limiting)",
  "settings.privacy_pin_title": "4-Digit Passcode",
  "settings.privacy_pin_hint": "Enter new 4-digit code",
  "settings.privacy_set_pin_btn": "Set PIN",
  "settings.privacy_lock_caveat": "Screen lock prevents casual viewing when stepping away. It is not cryptographic disk encryption.",
  "settings.privacy_blur_title": "Privacy Blur on Inactivity",
  "settings.privacy_blur_desc": "Blur notes and thoughts when you switch tabs or leave window",
  "settings.privacy_autolock_label": "Auto-Lock Inactivity Timer",
  "settings.privacy_lock_never": "Never (Manual lock only)",
  "settings.privacy_lock_immediate": "Immediately when tab loses focus",
  "settings.privacy_lock_1min": "After 1 minute of inactivity",
  "settings.privacy_lock_5min": "After 5 minutes of inactivity",
  "settings.privacy_lock_15min": "After 15 minutes of inactivity",
  "settings.privacy_autolock_desc": "Automatically locks the app when you step away from your device.",
  "settings.privacy_cache_label": "Local Data & Search Cache",
  "settings.privacy_clear_cache_title": "Clear Search & AI Cache",
  "settings.privacy_clear_cache_desc": "Purge locally cached semantic search queries and temporary index data",
  "settings.privacy_clear_cache_btn": "Clear Cache",
  "settings.privacy_layers_title": "Three-Layer Storage & Privacy Architecture",
  "settings.privacy_layer1_title": "Layer 1: Local-First Storage (Active)",
  "settings.privacy_layer1_badge": "100% Free Forever",
  "settings.privacy_layer1_desc": "Stored directly in your browser's IndexedDB / localStorage. Completely functional offline, no login required, zero remote telemetry.",
  "settings.privacy_layer2_title": "Layer 2: Encrypted Personal Backup (Active)",
  "settings.privacy_layer2_badge": "AES-256-GCM",
  "settings.privacy_layer2_desc": "Export encrypted archive files protected with your personal password. Data can be transferred securely across any personal machine.",
  "settings.privacy_layer3_title": "Layer 3: Optional Cloud Sync (In Progress)",
  "settings.privacy_layer3_badge": "Server Encrypted",
  "settings.privacy_layer3_desc": "Multi-device synchronization via encrypted Supabase storage. Optional - your local offline data remains primary.",
  "settings.privacy_ai_telemetry_guarantee": "AI Telemetry Guarantee: Operational logs only track timestamp, provider model, and credit deductions. Logs NEVER record prompt text, note content, or AI responses.",
  "settings.privacy_revoke_ai_consent_btn": "Revoke Remote AI Processing Consent",
  "settings.backup_title": "Data & Backup",
  "settings.backup_desc": "Manage cloud sync, download backups, and restore your workspace.",
  "settings.backup_cloud_sync_title": "Supabase Cloud Sync",
  "settings.backup_connected_badge": "Connected",
  "settings.backup_local_badge": "Local-Only",
  "settings.backup_connected_account": "Connected account",
  "settings.backup_sync_now_btn": "Sync Now",
  "settings.backup_delete_cloud_btn": "Delete Cloud Copy",
  "settings.backup_snapshot_title": "Safety Snapshot Available",
  "settings.backup_snapshot_desc": "A safety snapshot was saved before your last restore.",
  "settings.backup_undo_restore_btn": "Undo Last Restore",
  "settings.backup_workspace_label": "Backup Workspace",
  "settings.backup_workspace_desc": "Save a full local copy of your data",
  "settings.backup_download_enc_btn": "Download Encrypted Backup (.mjenc)",
  "settings.backup_download_json_btn": "Download Standard JSON (.json)",
  "settings.backup_restore_label": "Restore Workspace",
  "settings.backup_restore_desc": "Recover from a previous backup file",
  "settings.backup_select_file_btn": "Select File to Restore...",
  "settings.backup_exports_label": "Individual File & Spreadsheet Exports",
  "settings.backup_exports_desc": "(Markdown, Obsidian Vault, CSVs)",
  "settings.backup_export_md_title": "Notes & Journal (Markdown)",
  "settings.backup_obsidian_btn": "Obsidian Vault (.zip)",
  "settings.backup_unified_md_btn": "Unified Markdown (.md)",
  "settings.backup_spreadsheets_title": "Spreadsheets (CSV for Excel / Sheets)",
  "settings.backup_tasks_csv_btn": "Tasks (.csv)",
  "settings.backup_goals_csv_btn": "Goals (.csv)",
  "settings.backup_habits_csv_btn": "Habits (.csv)",
  "settings.backup_journal_csv_btn": "Journal (.csv)",
  "settings.backup_all_csv_btn": "All CSVs (.zip)",
  "settings.backup_device_storage_label": "Device Storage",
  "settings.backup_request_persist_btn": "Request Persistence",
  "settings.backup_storage_notes": "Notes:",
  "settings.backup_storage_journal": "Journal:",
  "settings.backup_storage_tasks_goals": "Tasks & Goals:",
  "settings.backup_storage_other": "Other:",
  "settings.backup_temp_cache_title": "Temporary offline & search cache",
  "settings.backup_purge_cache_btn": "Purge Cache",
  "settings.backup_reset_local_btn": "Reset Local Data",
  "settings.access_title": "Accessibility & Writing",
  "settings.access_desc": "Fine-tune reading accessibility, motion reduction, and text direction.",
  "settings.direction_ltr_full": "Left-to-Right (LTR - English, Spanish, European languages)",
  "settings.direction_rtl_full": "Right-to-Left (RTL - Arabic, Hebrew, Urdu, Persian)",
  "settings.app_direction_desc": "Flips the entire application layout, sidebar navigation, and reading flow.",
  "settings.access_writing_flow_label": "Note & Editor Writing Flow",
  "settings.auto_detect_dir_desc": "Automatically adjusts note cards and editor text alignment based on typed language (e.g. Arabic vs English)",
  "settings.access_visual_controls_label": "Visual & Motion Controls",
  "settings.access_high_contrast_title": "High Contrast Mode",
  "settings.access_high_contrast_desc": "Enhance element boundaries, button borders, and text contrast for improved readability",
  "settings.access_reduce_motion_title": "Reduce Motion",
  "settings.access_reduce_motion_desc": "Disable smooth sliding animations, modal zoom effects, and hover transforms",
  "settings.access_shortcuts_label": "Keyboard Shortcuts",
  "settings.access_shortcut_search": "Global Search",
  "settings.access_shortcut_settings": "Open Settings",
  "settings.access_shortcut_close": "Close Modal / Overlay",
  "settings.access_shortcut_jump": "Jump to Section",
  "settings.about_app_name": "My Journey",
  "settings.about_check_updates_btn": "Check for Updates",
  "settings.about_faq_label": "Frequently Asked Questions",
  "settings.about_faq_q1": "Where is my data stored?",
  "settings.about_faq_a1": "My Journey is local-first. Your notes, goals, and habits reside on this device inside IndexedDB. If you connect an account, they sync to Supabase for multi-device access.",
  "settings.about_faq_q2": "Can I use My Journey completely offline?",
  "settings.about_faq_a2": "Yes. All core tools (Brain Dump, Tasks, Calendar, Progress, Journal, Local AI heuristics, and Data Export) work 100% offline without network connectivity.",
  "settings.about_faq_q3": "How do I backup and restore my notes?",
  "settings.about_faq_a3": "Visit the Data & Backup tab to download an encrypted backup (.mjenc) or standard JSON archive. You can restore your data at any time from the same screen.",
  "settings.about_faq_q4": "How does the AI writing assistant work?",
  "settings.about_faq_a4": "By default, writing tools use offline heuristic algorithms running directly on your machine. You can optionally connect your own API key (BYOK) for advanced LLM assistance.",
  "settings.about_feedback_label": "Feedback & Bug Reports",
  "settings.about_feedback_desc": "Help us improve My Journey",
  "settings.about_send_feedback_btn": "Send Feedback",
  "settings.about_privacy_guarantee": "Privacy Guarantee",
  "settings.about_opensource_stack": "Open Source Stack",
  "settings.all_saved": "All changes saved",
  "settings.unsaved_changes": "Unsaved changes",
  "settings.discard_changes": "Cancel",
  "settings.save_changes": "Save Changes",
  "settings.storage_engine_idb": "IndexedDB (Local-First)",
  "settings.storage_engine_local": "localStorage (Fallback)",
  "settings.storage_persist_active": "Persistent Storage Active",
  "settings.storage_persist_standard": "Standard Storage",
  "settings.sync_connected": "Connected",
  "settings.sync_local_only": "Local-Only",
  "settings.sync_last_synced": "Last synced: {time}",
  "settings.sync_last_recently": "Last synced: Recently",
  "settings.sync_last_never": "Last synced: Never",
  "settings.sync_local_active": "Local storage active",
  "settings.plan_plus_name": "My Journey Plus",
  "settings.plan_credits_available": "{available} of {allocated} credits available",
  "settings.plan_credits_reset_auto": "Credits reset automatically on {date} (UTC).",
  "settings.ai_plan_plus": "Plus",
  "settings.ai_credits_count": "{available} / {allocated} credits",
  "settings.ai_credits_reset_short": "Resets {date} (UTC)",
  "settings.sync_syncing": "Syncing...",
  "settings.sync_sync_now": "Sync Now",
  "settings.about_checking_updates": "Checking...",
  "settings.privacy_pin_saved": "PIN is configured. Enter 4 digits to change it.",
  "settings.privacy_pin_empty": "No PIN configured. Set a 4-digit passcode below.",
  "settings.notif_unsupported": "Unsupported",
  "settings.notif_unavailable": "Unavailable",
  "settings.notif_active": "Active",
  "settings.notif_enabled": "Enabled",
  "settings.notif_blocked": "Blocked",
  "settings.notif_blocked_browser": "Blocked in Browser",
  "settings.notif_not_enabled": "Not Enabled",
  "settings.ai_notice_title": "Storage & Privacy Notice",
  "settings.ai_provider_openai": "OpenAI",
  "settings.ai_provider_groq": "Groq (Ultra-fast)",
  "settings.ai_provider_anthropic": "Anthropic",
  "settings.ai_heuristic_label": "Local Heuristic Engine:",
  "settings.ai_byok_label": "BYOK Cloud Processing:",
  "settings.ai_notraining_label": "Zero Training:",
  "settings.plan_prices_unavailable": "Prices unavailable right now. Try again",
  "settings.plan_learn_more": "Learn More About Plus",
  "feedback.title": "Send Feedback & Bug Report",
  "feedback.category_label": "Category",
  "feedback.cat_bug": "Bug Report",
  "feedback.cat_feature": "Feature Request",
  "feedback.cat_feedback": "General Feedback / Suggestion",
  "feedback.cat_question": "Question",
  "feedback.message_label": "Message",
  "feedback.diagnostics_label": "System Diagnostics",
  "feedback.copy_info_btn": "Copy Info",
  "feedback.cancel_btn": "Cancel",
  "feedback.send_btn": "Send Feedback"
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
  "quill.voice_dictate": "الإملاء الصوتي",
  "settings.font_modern": "عصري (Inter)",
  "settings.font_classic": "كلاسيكي (Lora)",
  "settings.font_technical": "تقني (Mono)",
  "settings.font_size_small": "صغير (14 بكسل)",
  "settings.font_size_normal": "عادي (16 بكسل)",
  "settings.font_size_large": "كبير (18 بكسل)",
  "settings.font_size_xlarge": "كبير جدا (20 بكسل)",
  "settings.notes_title": "تفضيلات تدوين الملاحظات",
  "settings.notes_desc": "تخصيص الإعدادات الافتراضية لإنشاء الملاحظات وفرزها وتنظيمها.",
  "settings.notes_default_view_label": "طريقة عرض الملاحظات الافتراضية",
  "settings.notes_view_grid": "عرض الشبكة",
  "settings.notes_view_list": "عرض القائمة",
  "settings.notes_default_sort_label": "الفرز الافتراضي",
  "settings.notes_sort_created": "تاريخ الإنشاء (الأحدث أولا)",
  "settings.notes_sort_edited": "المعدلة حديثا",
  "settings.notes_sort_alpha": "أبجديا (أ - ي)",
  "settings.notes_default_color_label": "اللون الافتراضي للملاحظة",
  "settings.notes_show_preview_title": "عرض معاينات المحتوى",
  "settings.notes_show_preview_desc": "عرض مقتطفات من النص مباشرة على بطاقات الملاحظات في الشبكة",
  "settings.notes_show_timestamps_title": "الطوابع الزمنية للبطاقات",
  "settings.notes_show_timestamps_desc": "إظهار تاريخ الإنشاء على الملاحظات الفردية",
  "settings.notes_confirm_delete_title": "تأكيد الحذف",
  "settings.notes_confirm_delete_desc": "طلب تأكيد قبل حذف الملاحظات نهائيا",
  "settings.ai_title": "المساعد الذكي للكتابة",
  "settings.ai_desc": "تخصيص مزودي الذكاء الاصطناعي وتفضيلات الخصوصية وسلوك التحرير المساعد.",
  "settings.ai_allowance_title": "الحصة الشهرية للذكاء الاصطناعي",
  "settings.ai_plan_free": "مجاني",
  "settings.ai_resets_desc": "يتم التجديد تلقائيا في الأول من كل شهر ميلادي (UTC)",
  "settings.ai_view_plan_btn": "عرض تفاصيل الخطة",
  "settings.ai_style_label": "أسلوب التصحيح والاقتراح",
  "settings.ai_style_clearer": "اقتراح صياغة أوضح وسلاسة لغوية",
  "settings.ai_style_strict": "قواعد ونطق إملائي صارم فقط",
  "settings.ai_preserve_voice_title": "الحفاظ على النبرة الأصلية",
  "settings.ai_preserve_voice_desc": "الحفاظ على التعبيرات والأسلوب الإيقاعي الطبيعي الخاص بك",
  "settings.ai_auto_metadata_title": "توليد العناوين والوسوم تلقائيا",
  "settings.ai_auto_metadata_desc": "توليد وسوم وعناوين ملائمة لأفكار مسودة الخواطر الجديدة",
  "settings.ai_remote_processing_title": "السماح بالمعالجة السحابية للذكاء الاصطناعي",
  "settings.ai_remote_processing_desc": "تمكين إرسال مقتطفات نصية إلى مزودي نماذج اللغة المحددين",
  "settings.ai_provider_mode_label": "نمط مزود الذكاء الاصطناعي",
  "settings.ai_mode_cloud": "السحابة الذكية (Vercel Edge - قريبا)",
  "settings.ai_mode_local": "محلي فقط (قواعد أساسية - دون اتصال)",
  "settings.ai_mode_byok": "استخدام مفتاحك الخاص (BYOK)",
  "settings.ai_mode_hint": "اختر كيفية معالجة ميزات الذكاء الاصطناعي. يتيح نمط المفتاح الخاص أقصى درجات الخصوصية.",
  "settings.ai_byok_provider_label": "مزود واجهة برمجة التطبيقات",
  "settings.ai_byok_key_label": "مفتاح API",
  "settings.ai_byok_hint": "يتم حفظ مفتاحك محليا في متصفحك ولا يصل إلى خوادمنا أبدا.",
  "settings.ai_guarantee_title": "ضمان الخصوصية والتحكم في البيانات",
  "settings.ai_guarantee_local": "المحرك المحلي: افتراضيا، تعمل أدوات الكتابة بالكامل داخل متصفحك دون اتصالات بالشبكة أو تتبع.",
  "settings.ai_guarantee_byok": "معالجة المفتاح الخاص: عند التفعيل، يتم إرسال النص مباشرة من متصفحك إلى المزود المختار بمفتاحك دون وسيط أو احتفاظ بالسجلات.",
  "settings.ai_guarantee_notraining": "عدم التدريب: لا يتم جمع ملاحظاتك أو يومياتك أو استخدامها مطلقا لتدريب النماذج.",
  "settings.ai_purge_keys_btn": "مسح مفاتيح الذكاء الاصطناعي المحفوظة",
  "settings.ai_download_audit_btn": "تنزيل تقرير تدقيق الخصوصية",
  "settings.plan_title": "الخطة ورصيد الذكاء الاصطناعي",
  "settings.plan_desc": "إدارة استحقاق حسابك والحصص الشهرية ومزايا الاشتراك.",
  "settings.plan_zero_paywall_title": "لا حجب على الإنتاجية الأساسية",
  "settings.plan_zero_paywall_desc": "الملاحظات الأساسية والعادات والأهداف والنسخ الاحتياطي وتصدير البيانات مجانية 100% ودائمة. الاشتراكات تضيف سعة توليد إضافية للذكاء الاصطناعي.",
  "settings.plan_current_label": "خطة مساحة العمل الحالية",
  "settings.plan_free_name": "خطة مساحة العمل المجانية",
  "settings.plan_free_badge": "خطة مجانية",
  "settings.plan_plus_badge": "خطة بلس نشطة",
  "settings.plan_allowance_label": "الحصة الشهرية للذكاء الاصطناعي",
  "settings.plan_never_blocked": "لا حجب إطلاقا: البدائل المحلية تظل متاحة دائما",
  "settings.plan_ref_title": "دليل استهلاك رصيد عمليات الذكاء الاصطناعي",
  "settings.plan_op_grammar": "القواعد والإملاء",
  "settings.plan_op_voice": "تحسين الصياغة والنبرة",
  "settings.plan_op_summarize": "تلخيص المحتوى",
  "settings.plan_op_organize": "منظم مسودة الخواطر",
  "settings.plan_op_goal": "مخطط إجراءات الأهداف",
  "settings.plan_op_insights": "تحليلات الأنماط والاتجاهات",
  "settings.plan_1_credit": "رصيد 1",
  "settings.plan_2_credits": "رصيدان",
  "settings.plan_upgrade_label": "الترقية إلى ماي جورني بلس",
  "settings.plan_plus_quota": "100 رصيد / شهريا",
  "settings.plan_plus_feat1": "100 رصيد شهري للمساعد الذكي ومنظم الخواطر ومخطط الأهداف.",
  "settings.plan_plus_feat2": "سمات متقدمة ولوحات ألوان بصرية وتقارير تقدم منسقة.",
  "settings.plan_plus_feat3": "يحصل المشتركون السنويون على حصة شهرية (100 رصيد/شهر) وليس كامل السنة مقدما.",
  "settings.plan_plus_feat4": "انتهاء الاشتراك لا يحذف ملاحظاتك ولا يقفلها أبدا؛ التصدير والاستعادة يظلان مجانيين دائما.",
  "settings.plan_restore_btn": "استعادة المشتريات",
  "settings.plan_billing_footer": "تتم إدارة الفواتير بأمان عبر Google Play / Supabase.",
  "settings.notifications_title": "الإشعارات والتنبيهات",
  "settings.notifications_desc": "إدارة تنبيهات التذكير والموجز اليومي وملخصات الإنتاجية.",
  "settings.notif_desktop_title": "إشعارات سطح المكتب في المتصفح",
  "settings.notif_desktop_desc": "استلام نوافذ التنبيه حتى عند تشغيل ماي جورني في علامة تبويب خلفية",
  "settings.notif_test_btn": "إرسال تنبيه تجريبي",
  "settings.notif_enable_btn": "تفعيل",
  "settings.notif_habits_goals_label": "تنبيهات العادات والأهداف",
  "settings.notif_daily_reflection_title": "تذكير التأمل اليومي ومتابعة العادات",
  "settings.notif_daily_reflection_desc": "إشعار لتسجيل يومياتك ومتابعة عاداتك اليومية",
  "settings.notif_due_dates_title": "مواعيد استحقاق المهام والأهداف",
  "settings.notif_due_dates_desc": "إشعار عند حلول موعد المهام أو المحطات المجدولة",
  "settings.notif_streak_title": "تنبيه الحفاظ على سلسلة الإنجاز",
  "settings.notif_streak_desc": "تنبيه مسائي إذا لم يكتمل إنجاز العادة للحفاظ على السلسلة",
  "settings.notif_week_start_label": "بداية الأسبوع",
  "settings.notif_monday": "الاثنين (افتراضي)",
  "settings.notif_sunday": "الأحد",
  "settings.notif_week_start_desc": "تحديد العمود الأول في التقويم ومخططات تتبع العادات.",
  "settings.notif_sound_label": "صوت التنبيه",
  "settings.notif_sound_chime": "رنين هادئ",
  "settings.notif_sound_tap": "نقرة خفيفة",
  "settings.notif_sound_mute": "صامت (بدون صوت)",
  "settings.notif_sound_desc": "النغمة الصوتية المشغلة عند انطلاق التنبيهات.",
  "settings.notif_digest_title": "موجز التقدم الأسبوعي",
  "settings.notif_digest_desc": "عرض ملخص الإنتاجية مع نسب إنجاز العادات أسبوعيا",
  "settings.notif_mobile_push_label": "إشعارات الجوال (جاهزية تطبيق الويب PWA)",
  "settings.notif_pwa_title": "دعم إشعارات الويب وتطبيق PWA",
  "settings.notif_pwa_badge": "المتصفح مفعل أولا",
  "settings.notif_pwa_desc": "يستخدم ماي جورني إشعارات الويب القياسية؛ وعند تثبيته على الشاشة الرئيسية يرسل تنبيهات مدمجة.",
  "settings.notif_check_readiness_btn": "فحص جاهزية الإشعارات",
  "settings.privacy_title": "الخصوصية والأمان",
  "settings.privacy_desc": "حماية يومياتك الخاصة وأفكارك وتأمين بياناتك المحلية.",
  "settings.privacy_lock_label": "قفل حماية الشاشة",
  "settings.privacy_passcode_title": "قفل الشاشة برمز سري",
  "settings.privacy_passcode_desc": "طلب رمز PIN من 4 أرقام لإظهار مساحة عملك (مع تحديد عدد المحاولات)",
  "settings.privacy_pin_title": "رمز المرور (4 أرقام)",
  "settings.privacy_pin_hint": "أدخل رمزا جديدا من 4 أرقام",
  "settings.privacy_set_pin_btn": "تعيين الرمز",
  "settings.privacy_lock_caveat": "قفل الشاشة يمنع التلصص عند الابتعاد، وليس تشفيرا كاملا للقرص.",
  "settings.privacy_blur_title": "حجب المحتوى عند عدم النشاط",
  "settings.privacy_blur_desc": "تمويه الملاحظات والأفكار عند تبديل علامات التبويب أو مغادرة النافذة",
  "settings.privacy_autolock_label": "مؤقت القفل التلقائي عند الخمول",
  "settings.privacy_lock_never": "أبدا (قفل يدوي فقط)",
  "settings.privacy_lock_immediate": "فورا عند فقدان التركيز على التبويب",
  "settings.privacy_lock_1min": "بعد دقيقة واحدة من الخمول",
  "settings.privacy_lock_5min": "بعد 5 دقائق من الخمول",
  "settings.privacy_lock_15min": "بعد 15 دقيقة من الخمول",
  "settings.privacy_autolock_desc": "يقفل التطبيق تلقائيا عند ابتعادك عن جهازك.",
  "settings.privacy_cache_label": "البيانات المحلية وذاكرة التخزين المؤقت للبحث",
  "settings.privacy_clear_cache_title": "مسح ذاكرة البحث والذكاء الاصطناعي",
  "settings.privacy_clear_cache_desc": "تفريغ استعلامات البحث الدلالي المؤقتة وبيانات الفهرس",
  "settings.privacy_clear_cache_btn": "مسح التخزين المؤقت",
  "settings.privacy_layers_title": "بنية التخزين والخصوصية ثلاثية الطبقات",
  "settings.privacy_layer1_title": "الطبقة 1: التخزين المحلي أولا (نشط)",
  "settings.privacy_layer1_badge": "مجاني 100% إلى الأبد",
  "settings.privacy_layer1_desc": "تخزين مباشر في IndexedDB / localStorage. يعمل بلا إنترنت وبدون تسجيل ودون أي تتبع عن بُعد.",
  "settings.privacy_layer2_title": "الطبقة 2: النسخ الاحتياطي الشخصي المشفر (نشط)",
  "settings.privacy_layer2_badge": "AES-256-GCM",
  "settings.privacy_layer2_desc": "تصدير أرشيفات مشفرة ومحمية بكلمة مرورك لنقل بياناتك بأمان بين أجهزتك.",
  "settings.privacy_layer3_title": "الطبقة 3: المزامنة السحابية الاختيارية",
  "settings.privacy_layer3_badge": "تشفير على الخادم",
  "settings.privacy_layer3_desc": "مزامنة بين الأجهزة عبر Supabase مشفر. اختياري وبياناتك المحلية تظل الأساس.",
  "settings.privacy_ai_telemetry_guarantee": "ضمان قياسات الذكاء الاصطناعي: تسجل السجلات التشغيلية الوقت ونموذج المزود ورصيد الخصم فقط، ولا تسجل نصوص الملاحظات أو المدخلات إطلاقا.",
  "settings.privacy_revoke_ai_consent_btn": "إلغاء الموافقة على المعالجة السحابية للذكاء الاصطناعي",
  "settings.backup_title": "البيانات والنسخ الاحتياطي",
  "settings.backup_desc": "إدارة المزامنة وتنزيل النسخ الاحتياطية واستعادة مساحة عملك.",
  "settings.backup_cloud_sync_title": "مزامنة سحابة Supabase",
  "settings.backup_connected_badge": "متصل",
  "settings.backup_local_badge": "محلي فقط",
  "settings.backup_connected_account": "الحساب المتصل",
  "settings.backup_sync_now_btn": "مزامنة الآن",
  "settings.backup_delete_cloud_btn": "حذف النسخة السحابية",
  "settings.backup_snapshot_title": "تتوفر لقطة أمان احتياطية",
  "settings.backup_snapshot_desc": "تم حفظ لقطة أمان احتياطية قبل عملية الاستعادة الأخيرة.",
  "settings.backup_undo_restore_btn": "التراجع عن الاستعادة الأخيرة",
  "settings.backup_workspace_label": "النسخ الاحتياطي لمساحة العمل",
  "settings.backup_workspace_desc": "حفظ نسخة محلية كاملة من بياناتك",
  "settings.backup_download_enc_btn": "تنزيل نسخة احتياطية مشفرة (.mjenc)",
  "settings.backup_download_json_btn": "تنزيل ملف JSON قياسي (.json)",
  "settings.backup_restore_label": "استعادة مساحة العمل",
  "settings.backup_restore_desc": "الاستعادة من ملف نسخة احتياطية سابق",
  "settings.backup_select_file_btn": "اختيار ملف للاستعادة...",
  "settings.backup_exports_label": "تصدير الملفات والجداول بشكل فردي",
  "settings.backup_exports_desc": "(ماركداون، خزينة أوبسيديان، جداول CSV)",
  "settings.backup_export_md_title": "الملاحظات واليوميات (Markdown)",
  "settings.backup_obsidian_btn": "خزينة أوبسيديان (.zip)",
  "settings.backup_unified_md_btn": "ملف ماركداون موحد (.md)",
  "settings.backup_spreadsheets_title": "جداول البيانات (CSV لبرامج Excel وجداول البيانات)",
  "settings.backup_tasks_csv_btn": "المهام (.csv)",
  "settings.backup_goals_csv_btn": "الأهداف (.csv)",
  "settings.backup_habits_csv_btn": "العادات (.csv)",
  "settings.backup_journal_csv_btn": "اليوميات (.csv)",
  "settings.backup_all_csv_btn": "جميع ملفات CSV (.zip)",
  "settings.backup_device_storage_label": "تخزين الجهاز",
  "settings.backup_request_persist_btn": "طلب التخزين الدائم",
  "settings.backup_storage_notes": "الملاحظات:",
  "settings.backup_storage_journal": "اليوميات:",
  "settings.backup_storage_tasks_goals": "المهام والأهداف:",
  "settings.backup_storage_other": "أخرى:",
  "settings.backup_temp_cache_title": "ذاكرة التخزين المؤقت للبحث والعمل دون اتصال",
  "settings.backup_purge_cache_btn": "تفريغ الذاكرة المؤقتة",
  "settings.backup_reset_local_btn": "إعادة ضبط البيانات المحلية",
  "settings.access_title": "إمكانية الوصول والكتابة",
  "settings.access_desc": "ضبط إمكانية القراءة وتقليل الحركة واتجاه النص.",
  "settings.direction_ltr_full": "من اليسار إلى اليمين (LTR - الإنجليزية واللغات الأوروبية)",
  "settings.direction_rtl_full": "من اليمين إلى اليسار (RTL - العربية، العبرية، الأردية، الفارسية)",
  "settings.app_direction_desc": "يقلب تخطيط التطبيق بالكامل وشريط التنقل الجانبي واتجاه القراءة.",
  "settings.access_writing_flow_label": "انسيابية الكتابة في المحرر والملاحظات",
  "settings.auto_detect_dir_desc": "يعدل محاذاة بطاقات الملاحظات ونص المحرر تلقائيا بحسب لغة الكتابة (مثل العربية مقابل الإنجليزية)",
  "settings.access_visual_controls_label": "عناصر التحكم البصرية والحركية",
  "settings.access_high_contrast_title": "نمط التباين العالي",
  "settings.access_high_contrast_desc": "تعزيز حدود العناصر وأزرار التباين لتحسين وضوح القراءة",
  "settings.access_reduce_motion_title": "تقليل الحركة",
  "settings.access_reduce_motion_desc": "تعطيل تأثيرات الانزلاق والتكبير والانتقالات لتسهيل الحركة",
  "settings.access_shortcuts_label": "اختصارات لوحة المفاتيح",
  "settings.access_shortcut_search": "البحث الشامل",
  "settings.access_shortcut_settings": "فتح الإعدادات",
  "settings.access_shortcut_close": "إغلاق النافذة المنبثقة",
  "settings.access_shortcut_jump": "الانتقال إلى قسم",
  "settings.about_app_name": "ماي جورني",
  "settings.about_check_updates_btn": "التحقق من وجود تحديثات",
  "settings.about_faq_label": "الأسئلة الشائعة",
  "settings.about_faq_q1": "أين يتم تخزين بياناتي؟",
  "settings.about_faq_a1": "يعتمد ماي جورني مبدأ التخزين المحلي أولا؛ حيث تحفظ ملاحظاتك وعاداتك على هذا الجهاز في IndexedDB، وتتم المزامنة عبر Supabase عند تسجيل الدخول.",
  "settings.about_faq_q2": "هل يمكن استخدام ماي جورني بالكامل دون اتصال بالإنترنت؟",
  "settings.about_faq_a2": "نعم، كافة الأدوات الأساسية (مسودة الخواطر، المهام، التقويم، التقدم، اليوميات، وخوارزميات الذكاء الاصطناعي المحلية وتصدير البيانات) تعمل 100% بلا اتصال.",
  "settings.about_faq_q3": "كيف يمكنني إجراء نسخ احتياطي لملاحظاتي واستعادتها؟",
  "settings.about_faq_a3": "انتقل إلى تبويب البيانات والنسخ الاحتياطي لتنزيل أرشيف مشفر أو ملف JSON عادي، ويمكنك الاستعادة في أي وقت من نفس الشاشة.",
  "settings.about_faq_q4": "كيف يعمل المساعد الذكي للكتابة؟",
  "settings.about_faq_a4": "افتراضيا، تستخدم أدوات الكتابة خوارزميات تحليلية تعمل مباشرة على جهازك دون اتصال. يمكنك اختياريا ربط مفتاحك الخاص للحصول على قدرات متقدمة.",
  "settings.about_feedback_label": "الملاحظات والإبلاغ عن الأخطاء",
  "settings.about_feedback_desc": "ساعدنا في تحسين ماي جورني",
  "settings.about_send_feedback_btn": "إرسال ملاحظات",
  "settings.about_privacy_guarantee": "ضمان الخصوصية",
  "settings.about_opensource_stack": "البرمجيات مفتوحة المصدر",
  "settings.all_saved": "تم حفظ جميع التغييرات",
  "settings.unsaved_changes": "تغييرات غير محفوظة",
  "settings.discard_changes": "إلغاء",
  "settings.save_changes": "حفظ التغييرات",
  "settings.storage_engine_idb": "IndexedDB (محلي أولا)",
  "settings.storage_engine_local": "localStorage (احتياطي)",
  "settings.storage_persist_active": "التخزين الدائم نشط",
  "settings.storage_persist_standard": "تخزين قياسي",
  "settings.sync_connected": "متصل",
  "settings.sync_local_only": "محلي فقط",
  "settings.sync_last_synced": "آخر مزامنة: {time}",
  "settings.sync_last_recently": "آخر مزامنة: مؤخرا",
  "settings.sync_last_never": "آخر مزامنة: لم تتم بعد",
  "settings.sync_local_active": "التخزين المحلي نشط",
  "settings.plan_plus_name": "ماي جورني بلس",
  "settings.plan_credits_available": "{available} من {allocated} رصيد متاح",
  "settings.plan_credits_reset_auto": "يتم تجديد الرصيد تلقائيا في {date} (UTC).",
  "settings.ai_plan_plus": "بلس",
  "settings.ai_credits_count": "{available} / {allocated} رصيد",
  "settings.ai_credits_reset_short": "يتجدد في {date} (UTC)",
  "settings.sync_syncing": "جارٍ المزامنة...",
  "settings.sync_sync_now": "مزامنة الآن",
  "settings.about_checking_updates": "جارٍ الفحص...",
  "settings.privacy_pin_saved": "تم ضبط رمز PIN. أدخل 4 أرقام لتغييره.",
  "settings.privacy_pin_empty": "لم يتم ضبط رمز PIN. قم بتعيين رمز من 4 أرقام أدناه.",
  "settings.notif_unsupported": "غير مدعوم",
  "settings.notif_unavailable": "غير متاح",
  "settings.notif_active": "نشط",
  "settings.notif_enabled": "مفعل",
  "settings.notif_blocked": "محظور",
  "settings.notif_blocked_browser": "محظور في المتصفح",
  "settings.notif_not_enabled": "غير مفعل",
  "settings.ai_notice_title": "إشعار التخزين والخصوصية",
  "settings.ai_provider_openai": "OpenAI",
  "settings.ai_provider_groq": "Groq (فائق السرعة)",
  "settings.ai_provider_anthropic": "Anthropic",
  "settings.ai_heuristic_label": "المحرك التحليلي المحلي:",
  "settings.ai_byok_label": "معالجة المفتاح الخاص السحابية:",
  "settings.ai_notraining_label": "عدم تدريب النماذج:",
  "settings.plan_prices_unavailable": "الأسعار غير متاحة حاليا. حاول مجددا",
  "settings.plan_learn_more": "معرفة المزيد حول بلس",
  "feedback.title": "إرسال الملاحظات والإبلاغ عن الأخطاء",
  "feedback.category_label": "الفئة",
  "feedback.cat_bug": "إبلاغ عن خطأ",
  "feedback.cat_feature": "طلب ميزة",
  "feedback.cat_feedback": "ملاحظات عامة / اقتراح",
  "feedback.cat_question": "استفسار",
  "feedback.message_label": "الرسالة",
  "feedback.diagnostics_label": "تشخيصات النظام",
  "feedback.copy_info_btn": "نسخ المعلومات",
  "feedback.cancel_btn": "إلغاء",
  "feedback.send_btn": "إرسال الملاحظة"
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
