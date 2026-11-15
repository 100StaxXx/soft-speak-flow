export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      cosmiq_wallpaper_assets: Omit<Database["public"]["Tables"]["wallpaper_assets"], "Relationships"> & { Relationships: [] }
      cosmiq_daily_wallpaper_assignments: Omit<Database["public"]["Tables"]["daily_wallpaper_assignments"], "Relationships"> & { Relationships: [] }
      cosmiq_story_reading: {
        Row: { user_id: string; companion_id: string; source_type: string; source_id: string; position: number; finished_at: string | null; last_opened_at: string }
        Insert: { user_id: string; companion_id: string; source_type: string; source_id: string; position?: number; finished_at?: string | null; last_opened_at?: string }
        Update: { position?: number; finished_at?: string | null; last_opened_at?: string }
        Relationships: []
      }
      cosmiq_wellbeing_check_ins: {
        Row: { user_id: string; day: string; category: string; completed: boolean }
        Insert: { user_id: string; day: string; category: string; completed?: boolean }
        Update: { user_id?: string; day?: string; category?: string; completed?: boolean }
        Relationships: []
      }

      achievements: {
        Row: {
          achievement_type: string
          created_at: string | null
          description: string
          earned_at: string
          icon: string
          id: string
          metadata: Json | null
          tier: string
          title: string
          user_id: string
        }
        Insert: {
          achievement_type: string
          created_at?: string | null
          description: string
          earned_at?: string
          icon: string
          id?: string
          metadata?: Json | null
          tier?: string
          title: string
          user_id: string
        }
        Update: {
          achievement_type?: string
          created_at?: string | null
          description?: string
          earned_at?: string
          icon?: string
          id?: string
          metadata?: Json | null
          tier?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      activity_feed: {
        Row: {
          activity_data: Json
          activity_type: string
          created_at: string
          id: string
          is_read: boolean | null
          mentor_comment: string | null
          mentor_voice_url: string | null
          user_id: string
        }
        Insert: {
          activity_data?: Json
          activity_type: string
          created_at?: string
          id?: string
          is_read?: boolean | null
          mentor_comment?: string | null
          mentor_voice_url?: string | null
          user_id: string
        }
        Update: {
          activity_data?: Json
          activity_type?: string
          created_at?: string
          id?: string
          is_read?: boolean | null
          mentor_comment?: string | null
          mentor_voice_url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      adaptive_push_queue: {
        Row: {
          category: string | null
          created_at: string | null
          delivered: boolean | null
          id: string
          mentor_id: string | null
          message: string | null
          scheduled_for: string | null
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          delivered?: boolean | null
          id?: string
          mentor_id?: string | null
          message?: string | null
          scheduled_for?: string | null
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          delivered?: boolean | null
          id?: string
          mentor_id?: string | null
          message?: string | null
          scheduled_for?: string | null
          user_id?: string
        }
        Relationships: []
      }
      adaptive_push_settings: {
        Row: {
          categories: string[] | null
          created_at: string | null
          emotional_triggers: string[] | null
          enabled: boolean | null
          frequency: string | null
          id: string
          intensity: string | null
          last_category_index: number | null
          mentor_id: string | null
          primary_category: string | null
          time_window: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          categories?: string[] | null
          created_at?: string | null
          emotional_triggers?: string[] | null
          enabled?: boolean | null
          frequency?: string | null
          id?: string
          intensity?: string | null
          last_category_index?: number | null
          mentor_id?: string | null
          primary_category?: string | null
          time_window?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          categories?: string[] | null
          created_at?: string | null
          emotional_triggers?: string[] | null
          enabled?: boolean | null
          frequency?: string | null
          id?: string
          intensity?: string | null
          last_category_index?: number | null
          mentor_id?: string | null
          primary_category?: string | null
          time_window?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "adaptive_push_settings_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      adversary_essences: {
        Row: {
          absorbed_at: string
          adversary_name: string
          adversary_theme: string
          companion_id: string
          created_at: string
          encounter_id: string
          essence_description: string | null
          essence_name: string
          id: string
          rarity: string
          stat_boost: number
          stat_type: string
          user_id: string
        }
        Insert: {
          absorbed_at?: string
          adversary_name: string
          adversary_theme: string
          companion_id: string
          created_at?: string
          encounter_id: string
          essence_description?: string | null
          essence_name: string
          id?: string
          rarity?: string
          stat_boost?: number
          stat_type: string
          user_id: string
        }
        Update: {
          absorbed_at?: string
          adversary_name?: string
          adversary_theme?: string
          companion_id?: string
          created_at?: string
          encounter_id?: string
          essence_description?: string | null
          essence_name?: string
          id?: string
          rarity?: string
          stat_boost?: number
          stat_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "adversary_essences_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adversary_essences_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "astral_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "adversary_essences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      adversary_images: {
        Row: {
          created_at: string
          id: string
          image_url: string
          theme: string
          tier: string
          variant_index: number
        }
        Insert: {
          created_at?: string
          id?: string
          image_url: string
          theme: string
          tier: string
          variant_index?: number
        }
        Update: {
          created_at?: string
          id?: string
          image_url?: string
          theme?: string
          tier?: string
          variant_index?: number
        }
        Relationships: []
      }
      account_entitlements: {
        Row: {
          billing_customer_id: string | null
          billing_subscription_id: string | null
          created_at: string
          ends_at: string | null
          is_active: boolean
          metadata: Json
          plan: string | null
          source: string
          started_at: string | null
          status: string
          trial_ends_at: string | null
          trial_started_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          billing_customer_id?: string | null
          billing_subscription_id?: string | null
          created_at?: string
          ends_at?: string | null
          is_active?: boolean
          metadata?: Json
          plan?: string | null
          source?: string
          started_at?: string | null
          status?: string
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          billing_customer_id?: string | null
          billing_subscription_id?: string | null
          created_at?: string
          ends_at?: string | null
          is_active?: boolean
          metadata?: Json
          plan?: string | null
          source?: string
          started_at?: string | null
          status?: string
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_interactions: {
        Row: {
          ai_response: Json | null
          context_snapshot: Json | null
          created_at: string
          detected_intent: string | null
          id: string
          input_text: string | null
          interaction_type: string
          modifications: Json | null
          response_time_ms: number | null
          session_id: string | null
          user_action: string | null
          user_id: string
        }
        Insert: {
          ai_response?: Json | null
          context_snapshot?: Json | null
          created_at?: string
          detected_intent?: string | null
          id?: string
          input_text?: string | null
          interaction_type: string
          modifications?: Json | null
          response_time_ms?: number | null
          session_id?: string | null
          user_action?: string | null
          user_id: string
        }
        Update: {
          ai_response?: Json | null
          context_snapshot?: Json | null
          created_at?: string
          detected_intent?: string | null
          id?: string
          input_text?: string | null
          interaction_type?: string
          modifications?: Json | null
          response_time_ms?: number | null
          session_id?: string | null
          user_action?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_interactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_output_validation_log: {
        Row: {
          created_at: string | null
          id: string
          input_data: Json
          model_used: string
          output_data: Json
          response_time_ms: number | null
          template_key: string
          tokens_used: number | null
          user_id: string | null
          validation_errors: Json | null
          validation_passed: boolean
        }
        Insert: {
          created_at?: string | null
          id?: string
          input_data: Json
          model_used: string
          output_data: Json
          response_time_ms?: number | null
          template_key: string
          tokens_used?: number | null
          user_id?: string | null
          validation_errors?: Json | null
          validation_passed: boolean
        }
        Update: {
          created_at?: string | null
          id?: string
          input_data?: Json
          model_used?: string
          output_data?: Json
          response_time_ms?: number | null
          template_key?: string
          tokens_used?: number | null
          user_id?: string | null
          validation_errors?: Json | null
          validation_passed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "ai_output_validation_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      astral_encounters: {
        Row: {
          accuracy_score: number | null
          adversary_lore: string | null
          adversary_name: string
          adversary_theme: string
          adversary_tier: string
          companion_id: string
          completed_at: string | null
          created_at: string
          essence_earned: string | null
          id: string
          mini_game_type: string
          phases_completed: number | null
          result: string | null
          retry_available_at: string | null
          started_at: string
          stat_boost_amount: number | null
          stat_boost_type: string | null
          total_phases: number | null
          trigger_source_id: string | null
          trigger_type: string
          user_id: string
          xp_earned: number | null
        }
        Insert: {
          accuracy_score?: number | null
          adversary_lore?: string | null
          adversary_name: string
          adversary_theme: string
          adversary_tier?: string
          companion_id: string
          completed_at?: string | null
          created_at?: string
          essence_earned?: string | null
          id?: string
          mini_game_type: string
          phases_completed?: number | null
          result?: string | null
          retry_available_at?: string | null
          started_at?: string
          stat_boost_amount?: number | null
          stat_boost_type?: string | null
          total_phases?: number | null
          trigger_source_id?: string | null
          trigger_type: string
          user_id: string
          xp_earned?: number | null
        }
        Update: {
          accuracy_score?: number | null
          adversary_lore?: string | null
          adversary_name?: string
          adversary_theme?: string
          adversary_tier?: string
          companion_id?: string
          completed_at?: string | null
          created_at?: string
          essence_earned?: string | null
          id?: string
          mini_game_type?: string
          phases_completed?: number | null
          result?: string | null
          retry_available_at?: string | null
          started_at?: string
          stat_boost_amount?: number | null
          stat_boost_type?: string | null
          total_phases?: number | null
          trigger_source_id?: string | null
          trigger_type?: string
          user_id?: string
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "astral_encounters_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "astral_encounters_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_clips: {
        Row: {
          audio_url: string
          category: string
          created_at: string | null
          description: string | null
          duration_seconds: number | null
          id: string
          is_premium: boolean | null
          mentor_id: string | null
          title: string
        }
        Insert: {
          audio_url: string
          category: string
          created_at?: string | null
          description?: string | null
          duration_seconds?: number | null
          id?: string
          is_premium?: boolean | null
          mentor_id?: string | null
          title: string
        }
        Update: {
          audio_url?: string
          category?: string
          created_at?: string | null
          description?: string | null
          duration_seconds?: number | null
          id?: string
          is_premium?: boolean | null
          mentor_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_clips_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_history: {
        Row: {
          battle_log: Json | null
          cards_used: string[]
          completed_at: string | null
          damage_dealt: number | null
          damage_received: number | null
          id: string
          opponent_id: string | null
          opponent_type: string
          result: string
          rewards_claimed: Json | null
          started_at: string
          turns_taken: number | null
          user_id: string
          xp_earned: number | null
        }
        Insert: {
          battle_log?: Json | null
          cards_used: string[]
          completed_at?: string | null
          damage_dealt?: number | null
          damage_received?: number | null
          id?: string
          opponent_id?: string | null
          opponent_type: string
          result: string
          rewards_claimed?: Json | null
          started_at?: string
          turns_taken?: number | null
          user_id: string
          xp_earned?: number | null
        }
        Update: {
          battle_log?: Json | null
          cards_used?: string[]
          completed_at?: string | null
          damage_dealt?: number | null
          damage_received?: number | null
          id?: string
          opponent_id?: string | null
          opponent_type?: string
          result?: string
          rewards_claimed?: Json | null
          started_at?: string
          turns_taken?: number | null
          user_id?: string
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "battle_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_matches: {
        Row: {
          completed_at: string | null
          created_at: string | null
          current_round: number | null
          id: string
          max_rounds: number | null
          started_at: string | null
          status: string
          winner_user_id: string | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          current_round?: number | null
          id?: string
          max_rounds?: number | null
          started_at?: string | null
          status?: string
          winner_user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          current_round?: number | null
          id?: string
          max_rounds?: number | null
          started_at?: string | null
          status?: string
          winner_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "battle_matches_winner_user_id_fkey"
            columns: ["winner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_participants: {
        Row: {
          cards_used: string[]
          created_at: string | null
          eliminated_at: string | null
          energy: number | null
          id: string
          match_id: string
          placement: number | null
          user_id: string
          xp_earned: number | null
        }
        Insert: {
          cards_used: string[]
          created_at?: string | null
          eliminated_at?: string | null
          energy?: number | null
          id?: string
          match_id: string
          placement?: number | null
          user_id: string
          xp_earned?: number | null
        }
        Update: {
          cards_used?: string[]
          created_at?: string | null
          eliminated_at?: string | null
          energy?: number | null
          id?: string
          match_id?: string
          placement?: number | null
          user_id?: string
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "battle_participants_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_rankings: {
        Row: {
          id: string
          rank_points: number | null
          second_place: number | null
          third_place: number | null
          total_matches: number | null
          total_xp_earned: number | null
          updated_at: string | null
          user_id: string
          wins: number | null
        }
        Insert: {
          id?: string
          rank_points?: number | null
          second_place?: number | null
          third_place?: number | null
          total_matches?: number | null
          total_xp_earned?: number | null
          updated_at?: string | null
          user_id: string
          wins?: number | null
        }
        Update: {
          id?: string
          rank_points?: number | null
          second_place?: number | null
          third_place?: number | null
          total_matches?: number | null
          total_xp_earned?: number | null
          updated_at?: string | null
          user_id?: string
          wins?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "battle_rankings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      battle_rounds: {
        Row: {
          created_at: string | null
          id: string
          match_id: string
          player_actions: Json
          round_number: number
        }
        Insert: {
          created_at?: string | null
          id?: string
          match_id: string
          player_actions: Json
          round_number: number
        }
        Update: {
          created_at?: string | null
          id?: string
          match_id?: string
          player_actions?: Json
          round_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "battle_rounds_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "battle_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      card_move_assignments: {
        Row: {
          card_id: string
          id: string
          move_id: string
          slot_number: number
          unlocked_at: string
        }
        Insert: {
          card_id: string
          id?: string
          move_id: string
          slot_number?: number
          unlocked_at?: string
        }
        Update: {
          card_id?: string
          id?: string
          move_id?: string
          slot_number?: number
          unlocked_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_move_assignments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "companion_evolution_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_move_assignments_move_id_fkey"
            columns: ["move_id"]
            isOneToOne: false
            referencedRelation: "card_moves"
            referencedColumns: ["id"]
          },
        ]
      }
      card_moves: {
        Row: {
          accuracy: number
          base_power: number
          cooldown_turns: number | null
          created_at: string
          description: string | null
          element: string
          energy_cost: number
          id: string
          move_type: string
          name: string
          status_chance: number | null
          status_effect: string | null
        }
        Insert: {
          accuracy?: number
          base_power?: number
          cooldown_turns?: number | null
          created_at?: string
          description?: string | null
          element: string
          energy_cost?: number
          id?: string
          move_type?: string
          name: string
          status_chance?: number | null
          status_effect?: string | null
        }
        Update: {
          accuracy?: number
          base_power?: number
          cooldown_turns?: number | null
          created_at?: string
          description?: string | null
          element?: string
          energy_cost?: number
          id?: string
          move_type?: string
          name?: string
          status_chance?: number | null
          status_effect?: string | null
        }
        Relationships: []
      }
      challenge_progress: {
        Row: {
          completed: boolean | null
          created_at: string | null
          date: string
          id: string
          notes: string | null
          user_challenge_id: string | null
          user_id: string
        }
        Insert: {
          completed?: boolean | null
          created_at?: string | null
          date?: string
          id?: string
          notes?: string | null
          user_challenge_id?: string | null
          user_id: string
        }
        Update: {
          completed?: boolean | null
          created_at?: string | null
          date?: string
          id?: string
          notes?: string | null
          user_challenge_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_progress_user_challenge_id_fkey"
            columns: ["user_challenge_id"]
            isOneToOne: false
            referencedRelation: "user_challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenge_tasks: {
        Row: {
          challenge_id: string
          created_at: string | null
          day_number: number
          id: string
          task_description: string
          task_title: string
        }
        Insert: {
          challenge_id: string
          created_at?: string | null
          day_number: number
          id?: string
          task_description: string
          task_title: string
        }
        Update: {
          challenge_id?: string
          created_at?: string | null
          day_number?: number
          id?: string
          task_description?: string
          task_title?: string
        }
        Relationships: [
          {
            foreignKeyName: "challenge_tasks_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      challenges: {
        Row: {
          category: string | null
          created_at: string | null
          description: string
          duration_days: number
          id: string
          source: string | null
          title: string
          total_days: number
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description: string
          duration_days: number
          id?: string
          source?: string | null
          title: string
          total_days: number
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string
          duration_days?: number
          id?: string
          source?: string | null
          title?: string
          total_days?: number
        }
        Relationships: []
      }
      check_ins: {
        Row: {
          created_at: string | null
          date: string
          focus_goal: string | null
          id: string
          mood: number | null
          reflection: string | null
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          date?: string
          focus_goal?: string | null
          id?: string
          mood?: number | null
          reflection?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          date?: string
          focus_goal?: string | null
          id?: string
          mood?: number | null
          reflection?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      communities: {
        Row: {
          avatar_url: string | null
          banner_style: string | null
          created_at: string | null
          description: string | null
          emblem_icon: string | null
          frame_style: string | null
          glow_effect: string | null
          id: string
          invite_code: string
          is_public: boolean | null
          name: string
          owner_id: string
          particle_effect: string | null
          theme_color: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          banner_style?: string | null
          created_at?: string | null
          description?: string | null
          emblem_icon?: string | null
          frame_style?: string | null
          glow_effect?: string | null
          id?: string
          invite_code?: string
          is_public?: boolean | null
          name: string
          owner_id: string
          particle_effect?: string | null
          theme_color?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          banner_style?: string | null
          created_at?: string | null
          description?: string | null
          emblem_icon?: string | null
          frame_style?: string | null
          glow_effect?: string | null
          id?: string
          invite_code?: string
          is_public?: boolean | null
          name?: string
          owner_id?: string
          particle_effect?: string | null
          theme_color?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      community_members: {
        Row: {
          community_id: string
          id: string
          joined_at: string | null
          last_activity_at: string | null
          role: string | null
          total_contribution: number | null
          user_id: string
        }
        Insert: {
          community_id: string
          id?: string
          joined_at?: string | null
          last_activity_at?: string | null
          role?: string | null
          total_contribution?: number | null
          user_id: string
        }
        Update: {
          community_id?: string
          id?: string
          joined_at?: string | null
          last_activity_at?: string | null
          role?: string | null
          total_contribution?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_behavior_log: {
        Row: {
          activity_gaps: Json | null
          behavior_date: string
          check_ins: number | null
          completion_velocity: number | null
          created_at: string | null
          first_activity_time: string | null
          habits_completed: number | null
          id: string
          is_binge: boolean | null
          last_activity_time: string | null
          tasks_completed: number | null
          user_id: string
        }
        Insert: {
          activity_gaps?: Json | null
          behavior_date?: string
          check_ins?: number | null
          completion_velocity?: number | null
          created_at?: string | null
          first_activity_time?: string | null
          habits_completed?: number | null
          id?: string
          is_binge?: boolean | null
          last_activity_time?: string | null
          tasks_completed?: number | null
          user_id: string
        }
        Update: {
          activity_gaps?: Json | null
          behavior_date?: string
          check_ins?: number | null
          completion_velocity?: number | null
          created_at?: string | null
          first_activity_time?: string | null
          habits_completed?: number | null
          id?: string
          is_binge?: boolean | null
          last_activity_time?: string | null
          tasks_completed?: number | null
          user_id?: string
        }
        Relationships: []
      }
      companion_attribute_events: {
        Row: {
          amount_awarded: number
          amount_requested: number
          apply_echo_gains: boolean
          attribute: string
          attribute_after: number
          attribute_before: number
          cap_applied: boolean
          companion_id: string
          created_at: string
          echo_amount: number
          id: string
          source_event: string
          source_key: string
          user_id: string
        }
        Insert: {
          amount_awarded: number
          amount_requested: number
          apply_echo_gains?: boolean
          attribute: string
          attribute_after: number
          attribute_before: number
          cap_applied?: boolean
          companion_id: string
          created_at?: string
          echo_amount?: number
          id?: string
          source_event: string
          source_key: string
          user_id: string
        }
        Update: {
          amount_awarded?: number
          amount_requested?: number
          apply_echo_gains?: boolean
          attribute?: string
          attribute_after?: number
          attribute_before?: number
          cap_applied?: boolean
          companion_id?: string
          created_at?: string
          echo_amount?: number
          id?: string
          source_event?: string
          source_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_attribute_events_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_attribute_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_stat_analyses: {
        Row: {
          analysis_date: string
          companion_id: string
          created_at: string | null
          id: string
          mentor_id: string | null
          payload: Json
          updated_at: string | null
          user_id: string
        }
        Insert: {
          analysis_date: string
          companion_id: string
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          payload: Json
          updated_at?: string | null
          user_id: string
        }
        Update: {
          analysis_date?: string
          companion_id?: string
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          payload?: Json
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_stat_analyses_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_stat_analyses_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_stat_analyses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_evolution_cards: {
        Row: {
          bond_level: number | null
          card_id: string
          companion_id: string
          created_at: string | null
          creature_name: string
          element: string
          energy_cost: number
          evolution_id: string
          evolution_stage: number
          frame_type: string
          generated_at: string | null
          id: string
          image_url: string | null
          lore_seed: string
          rarity: string
          species: string
          stats: Json
          story_text: string
          traits: string[] | null
          user_id: string
        }
        Insert: {
          bond_level?: number | null
          card_id: string
          companion_id: string
          created_at?: string | null
          creature_name: string
          element: string
          energy_cost?: number
          evolution_id: string
          evolution_stage: number
          frame_type: string
          generated_at?: string | null
          id?: string
          image_url?: string | null
          lore_seed: string
          rarity: string
          species: string
          stats?: Json
          story_text: string
          traits?: string[] | null
          user_id: string
        }
        Update: {
          bond_level?: number | null
          card_id?: string
          companion_id?: string
          created_at?: string | null
          creature_name?: string
          element?: string
          energy_cost?: number
          evolution_id?: string
          evolution_stage?: number
          frame_type?: string
          generated_at?: string | null
          id?: string
          image_url?: string | null
          lore_seed?: string
          rarity?: string
          species?: string
          stats?: Json
          story_text?: string
          traits?: string[] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_evolution_cards_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_evolution_cards_evolution_id_fkey"
            columns: ["evolution_id"]
            isOneToOne: false
            referencedRelation: "companion_evolutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_evolution_cards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_evolutions: {
        Row: {
          animation_completed_at: string | null
          animation_error_code: string | null
          animation_error_message: string | null
          animation_prompt: string | null
          animation_provider: string | null
          animation_provider_model: string | null
          animation_provider_task_id: string | null
          animation_presented_at: string | null
          animation_requested_at: string | null
          animation_status: string | null
          animation_storage_path: string | null
          animation_video_url: string | null
          cinema_event_id: string | null
          companion_id: string
          evolved_at: string
          generation_metadata: Json | null
          id: string
          image_url: string
          stage: number
          xp_at_evolution: number
        }
        Insert: {
          animation_completed_at?: string | null
          animation_error_code?: string | null
          animation_error_message?: string | null
          animation_prompt?: string | null
          animation_provider?: string | null
          animation_provider_model?: string | null
          animation_provider_task_id?: string | null
          animation_presented_at?: string | null
          animation_requested_at?: string | null
          animation_status?: string | null
          animation_storage_path?: string | null
          animation_video_url?: string | null
          cinema_event_id?: string | null
          companion_id: string
          evolved_at?: string
          generation_metadata?: Json | null
          id?: string
          image_url: string
          stage: number
          xp_at_evolution: number
        }
        Update: {
          animation_completed_at?: string | null
          animation_error_code?: string | null
          animation_error_message?: string | null
          animation_prompt?: string | null
          animation_provider?: string | null
          animation_provider_model?: string | null
          animation_provider_task_id?: string | null
          animation_presented_at?: string | null
          animation_requested_at?: string | null
          animation_status?: string | null
          animation_storage_path?: string | null
          animation_video_url?: string | null
          cinema_event_id?: string | null
          companion_id?: string
          evolved_at?: string
          generation_metadata?: Json | null
          id?: string
          image_url?: string
          stage?: number
          xp_at_evolution?: number
        }
        Relationships: [
          {
            foreignKeyName: "companion_evolutions_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_animation_jobs: {
        Row: {
          companion_id: string
          completed_at: string | null
          created_at: string
          error_code: string | null
          error_message: string | null
          evolution_id: string
          id: string
          next_retry_at: string | null
          prompt: string
          provider: string
          provider_model: string
          provider_status: string | null
          provider_task_id: string | null
          requested_at: string
          retry_count: number
          source_image_url: string
          stage: number
          started_at: string | null
          status: string
          storage_path: string | null
          updated_at: string
          user_id: string
          video_url: string | null
        }
        Insert: {
          companion_id: string
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          evolution_id: string
          id?: string
          next_retry_at?: string | null
          prompt: string
          provider?: string
          provider_model: string
          provider_status?: string | null
          provider_task_id?: string | null
          requested_at?: string
          retry_count?: number
          source_image_url: string
          stage: number
          started_at?: string | null
          status?: string
          storage_path?: string | null
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          companion_id?: string
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          evolution_id?: string
          id?: string
          next_retry_at?: string | null
          prompt?: string
          provider?: string
          provider_model?: string
          provider_status?: string | null
          provider_task_id?: string | null
          requested_at?: string
          retry_count?: number
          source_image_url?: string
          stage?: number
          started_at?: string | null
          status?: string
          storage_path?: string | null
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companion_animation_jobs_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_animation_jobs_evolution_id_fkey"
            columns: ["evolution_id"]
            isOneToOne: true
            referencedRelation: "companion_evolutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_animation_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_evolution_jobs: {
        Row: {
          companion_id: string
          completed_at: string | null
          created_at: string
          error_code: string | null
          error_message: string | null
          id: string
          next_retry_at: string | null
          requested_at: string
          requested_stage: number
          result_evolution_id: string | null
          result_image_url: string | null
          retry_count: number
          started_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          companion_id: string
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          next_retry_at?: string | null
          requested_at?: string
          requested_stage: number
          result_evolution_id?: string | null
          result_image_url?: string | null
          retry_count?: number
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          companion_id?: string
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          next_retry_at?: string | null
          requested_at?: string
          requested_stage?: number
          result_evolution_id?: string | null
          result_image_url?: string | null
          retry_count?: number
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_evolution_jobs_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_evolution_jobs_result_evolution_id_fkey"
            columns: ["result_evolution_id"]
            isOneToOne: false
            referencedRelation: "companion_evolutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_evolution_jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_preset_assets: {
        Row: {
          bucket_name: string
          created_at: string
          element: string
          preset_id: string
          stage_end: number
          stage_start: number
          state: string
          storage_path: string
          tier: string
          updated_at: string
        }
        Insert: {
          bucket_name?: string
          created_at?: string
          element: string
          preset_id: string
          stage_end: number
          stage_start: number
          state: string
          storage_path: string
          tier: string
          updated_at?: string
        }
        Update: {
          bucket_name?: string
          created_at?: string
          element?: string
          preset_id?: string
          stage_end?: number
          stage_start?: number
          state?: string
          storage_path?: string
          tier?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_preset_assets_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "companion_presets"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_presets: {
        Row: {
          anatomy_lock: string
          carousel_order: number
          created_at: string
          display_name: string
          id: string
          reveal_copy: string
          role: string
          signature_identity: string
          updated_at: string
        }
        Insert: {
          anatomy_lock: string
          carousel_order: number
          created_at?: string
          display_name: string
          id: string
          reveal_copy: string
          role: string
          signature_identity: string
          updated_at?: string
        }
        Update: {
          anatomy_lock?: string
          carousel_order?: number
          created_at?: string
          display_name?: string
          id?: string
          reveal_copy?: string
          role?: string
          signature_identity?: string
          updated_at?: string
        }
        Relationships: []
      }
      companion_interaction_memory: {
        Row: {
          answer_key: string | null
          companion_id: string
          companion_stage: number
          created_at: string
          id: string
          interaction_day: string
          interaction_kind: string
          prompt_key: string | null
          user_id: string
        }
        Insert: {
          answer_key?: string | null
          companion_id: string
          companion_stage?: number
          created_at?: string
          id?: string
          interaction_day?: string
          interaction_kind: string
          prompt_key?: string | null
          user_id: string
        }
        Update: {
          answer_key?: string | null
          companion_id?: string
          companion_stage?: number
          created_at?: string
          id?: string
          interaction_day?: string
          interaction_kind?: string
          prompt_key?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_interaction_memory_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_memorials: {
        Row: {
          companion_name: string
          core_element: string | null
          created_at: string | null
          days_together: number
          death_cause: string
          death_date: string
          final_evolution_stage: number | null
          final_image_url: string | null
          id: string
          legacy_traits_passed: Json | null
          memorial_image_url: string | null
          spirit_animal: string
          user_id: string
        }
        Insert: {
          companion_name: string
          core_element?: string | null
          created_at?: string | null
          days_together: number
          death_cause: string
          death_date: string
          final_evolution_stage?: number | null
          final_image_url?: string | null
          id?: string
          legacy_traits_passed?: Json | null
          memorial_image_url?: string | null
          spirit_animal: string
          user_id: string
        }
        Update: {
          companion_name?: string
          core_element?: string | null
          created_at?: string | null
          days_together?: number
          death_cause?: string
          death_date?: string
          final_evolution_stage?: number | null
          final_image_url?: string | null
          id?: string
          legacy_traits_passed?: Json | null
          memorial_image_url?: string | null
          spirit_animal?: string
          user_id?: string
        }
        Relationships: []
      }
      companion_memories: {
        Row: {
          companion_id: string
          created_at: string | null
          id: string
          last_referenced_at: string | null
          memory_context: Json | null
          memory_date: string
          memory_type: string
          referenced_count: number | null
          user_id: string
        }
        Insert: {
          companion_id: string
          created_at?: string | null
          id?: string
          last_referenced_at?: string | null
          memory_context?: Json | null
          memory_date?: string
          memory_type: string
          referenced_count?: number | null
          user_id: string
        }
        Update: {
          companion_id?: string
          created_at?: string | null
          id?: string
          last_referenced_at?: string | null
          memory_context?: Json | null
          memory_date?: string
          memory_type?: string
          referenced_count?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_memories_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_chats: {
        Row: {
          companion_id: string
          content: string
          created_at: string
          id: string
          input_mode: string | null
          metadata: Json
          role: "assistant" | "user"
          session_id: string
          source: string
          surface: string
          user_id: string
        }
        Insert: {
          companion_id: string
          content: string
          created_at?: string
          id?: string
          input_mode?: string | null
          metadata?: Json
          role: "assistant" | "user"
          session_id: string
          source?: string
          surface?: string
          user_id: string
        }
        Update: {
          companion_id?: string
          content?: string
          created_at?: string
          id?: string
          input_mode?: string | null
          metadata?: Json
          role?: "assistant" | "user"
          session_id?: string
          source?: string
          surface?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_chats_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_chat_threads: {
        Row: {
          archived_at: string | null
          companion_id: string
          created_at: string
          last_message_at: string
          last_openai_response_id: string | null
          message_count: number
          openai_conversation_id: string | null
          preview_text: string
          session_id: string
          surface: string
          title: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          companion_id: string
          created_at?: string
          last_message_at?: string
          last_openai_response_id?: string | null
          message_count?: number
          openai_conversation_id?: string | null
          preview_text: string
          session_id: string
          surface: string
          title: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          companion_id?: string
          created_at?: string
          last_message_at?: string
          last_openai_response_id?: string | null
          message_count?: number
          openai_conversation_id?: string | null
          preview_text?: string
          session_id?: string
          surface?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_chat_threads_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_pending_actions: {
        Row: {
          action_type: string
          affected_entities: Json | null
          cancelled_at: string | null
          companion_id: string
          confirmation_message: string | null
          confirmed_at: string | null
          created_at: string
          executed_at: string | null
          execution_error: Json | null
          execution_result: Json | null
          expires_at: string
          id: string
          idempotency_key: string
          intent: string
          metadata: Json | null
          normalized_payload: Json
          replaced_by_action_id: string | null
          session_id: string
          status: string
          summary: string
          thread_id: string
          user_id: string
        }
        Insert: {
          action_type: string
          affected_entities?: Json | null
          cancelled_at?: string | null
          companion_id: string
          confirmation_message?: string | null
          confirmed_at?: string | null
          created_at?: string
          executed_at?: string | null
          execution_error?: Json | null
          execution_result?: Json | null
          expires_at?: string
          id?: string
          idempotency_key: string
          intent: string
          metadata?: Json | null
          normalized_payload: Json
          replaced_by_action_id?: string | null
          session_id: string
          status?: string
          summary: string
          thread_id: string
          user_id: string
        }
        Update: {
          action_type?: string
          affected_entities?: Json | null
          cancelled_at?: string | null
          companion_id?: string
          confirmation_message?: string | null
          confirmed_at?: string | null
          created_at?: string
          executed_at?: string | null
          execution_error?: Json | null
          execution_result?: Json | null
          expires_at?: string
          id?: string
          idempotency_key?: string
          intent?: string
          metadata?: Json | null
          normalized_payload?: Json
          replaced_by_action_id?: string | null
          session_id?: string
          status?: string
          summary?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_pending_actions_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_pending_actions_replaced_by_action_id_fkey"
            columns: ["replaced_by_action_id"]
            isOneToOne: false
            referencedRelation: "companion_pending_actions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_pending_actions_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "companion_chat_threads"
            referencedColumns: ["session_id"]
          },
        ]
      }
      companion_pending_consequences: {
        Row: {
          companion_id: string
          consequence_type: string
          created_at: string | null
          id: string
          payload: Json | null
          processed: boolean | null
          processed_at: string | null
          trigger_date: string
          user_id: string
        }
        Insert: {
          companion_id: string
          consequence_type: string
          created_at?: string | null
          id?: string
          payload?: Json | null
          processed?: boolean | null
          processed_at?: string | null
          trigger_date: string
          user_id: string
        }
        Update: {
          companion_id?: string
          consequence_type?: string
          created_at?: string | null
          id?: string
          payload?: Json | null
          processed?: boolean | null
          processed_at?: string | null
          trigger_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_pending_consequences_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_narrative_choices: {
        Row: {
          chapter_number: number | null
          companion_id: string
          companion_reply: string | null
          consequence_tags: string[]
          created_at: string
          epic_id: string | null
          id: string
          option_key: string
          option_label: string
          prompt_key: string
          prompt_text: string
          response_note: string | null
          side_quest_status: string
          side_quest_task_id: string | null
          side_quest_title: string | null
          source_id: string
          source_type: string
          stage: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          chapter_number?: number | null
          companion_id: string
          companion_reply?: string | null
          consequence_tags?: string[]
          created_at?: string
          epic_id?: string | null
          id?: string
          option_key: string
          option_label: string
          prompt_key: string
          prompt_text: string
          response_note?: string | null
          side_quest_status?: string
          side_quest_task_id?: string | null
          side_quest_title?: string | null
          source_id: string
          source_type: string
          stage?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          chapter_number?: number | null
          companion_id?: string
          companion_reply?: string | null
          consequence_tags?: string[]
          created_at?: string
          epic_id?: string | null
          id?: string
          option_key?: string
          option_label?: string
          prompt_key?: string
          prompt_text?: string
          response_note?: string | null
          side_quest_status?: string
          side_quest_task_id?: string | null
          side_quest_title?: string | null
          source_id?: string
          source_type?: string
          stage?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_narrative_choices_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_narrative_choices_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_narrative_choices_side_quest_task_id_fkey"
            columns: ["side_quest_task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_narrative_memories: {
        Row: {
          companion_id: string
          created_at: string
          details: Json
          epic_id: string | null
          id: string
          memory_key: string
          memory_type: string
          salience: number
          source_choice_id: string | null
          status: string
          summary: string
          updated_at: string
          user_id: string
        }
        Insert: {
          companion_id: string
          created_at?: string
          details?: Json
          epic_id?: string | null
          id?: string
          memory_key: string
          memory_type: string
          salience?: number
          source_choice_id?: string | null
          status?: string
          summary: string
          updated_at?: string
          user_id: string
        }
        Update: {
          companion_id?: string
          created_at?: string
          details?: Json
          epic_id?: string | null
          id?: string
          memory_key?: string
          memory_type?: string
          salience?: number
          source_choice_id?: string | null
          status?: string
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_narrative_memories_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_narrative_memories_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_narrative_memories_source_choice_id_fkey"
            columns: ["source_choice_id"]
            isOneToOne: false
            referencedRelation: "companion_narrative_choices"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_postcards: {
        Row: {
          story_metadata: Json
          caption: string | null
          chapter_number: number | null
          chapter_title: string | null
          characters_featured: string[] | null
          clue_text: string | null
          companion_id: string
          created_at: string
          epic_id: string | null
          generated_at: string
          id: string
          image_url: string
          is_finale: boolean | null
          location_description: string
          location_name: string
          location_revealed: boolean | null
          milestone_percent: number
          prophecy_line: string | null
          seeds_planted: string[] | null
          story_content: string | null
          user_id: string
        }
        Insert: {
          story_metadata?: Json
          caption?: string | null
          chapter_number?: number | null
          chapter_title?: string | null
          characters_featured?: string[] | null
          clue_text?: string | null
          companion_id: string
          created_at?: string
          epic_id?: string | null
          generated_at?: string
          id?: string
          image_url: string
          is_finale?: boolean | null
          location_description: string
          location_name: string
          location_revealed?: boolean | null
          milestone_percent: number
          prophecy_line?: string | null
          seeds_planted?: string[] | null
          story_content?: string | null
          user_id: string
        }
        Update: {
          story_metadata?: Json
          caption?: string | null
          chapter_number?: number | null
          chapter_title?: string | null
          characters_featured?: string[] | null
          clue_text?: string | null
          companion_id?: string
          created_at?: string
          epic_id?: string | null
          generated_at?: string
          id?: string
          image_url?: string
          is_finale?: boolean | null
          location_description?: string
          location_name?: string
          location_revealed?: boolean | null
          milestone_percent?: number
          prophecy_line?: string | null
          seeds_planted?: string[] | null
          story_content?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_postcards_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companion_postcards_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_reactions: {
        Row: {
          channel: string
          context_tags: string[] | null
          cooldown_hours: number | null
          created_at: string | null
          id: string
          is_active: boolean | null
          moment_types: string[] | null
          source_systems: string[] | null
          text: string
          tone_tag: string | null
        }
        Insert: {
          channel?: string
          context_tags?: string[] | null
          cooldown_hours?: number | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          moment_types?: string[] | null
          source_systems?: string[] | null
          text: string
          tone_tag?: string | null
        }
        Update: {
          channel?: string
          context_tags?: string[] | null
          cooldown_hours?: number | null
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          moment_types?: string[] | null
          source_systems?: string[] | null
          text?: string
          tone_tag?: string | null
        }
        Relationships: []
      }
      companion_skins: {
        Row: {
          created_at: string | null
          css_effect: Json
          description: string | null
          id: string
          image_url: string | null
          name: string
          rarity: string | null
          skin_type: string
          unlock_requirement: number | null
          unlock_type: string
        }
        Insert: {
          created_at?: string | null
          css_effect: Json
          description?: string | null
          id?: string
          image_url?: string | null
          name: string
          rarity?: string | null
          skin_type: string
          unlock_requirement?: number | null
          unlock_type: string
        }
        Update: {
          created_at?: string | null
          css_effect?: Json
          description?: string | null
          id?: string
          image_url?: string | null
          name?: string
          rarity?: string | null
          skin_type?: string
          unlock_requirement?: number | null
          unlock_type?: string
        }
        Relationships: []
      }
      companion_stories: {
        Row: {
          story_metadata: Json
          bond_moment: string
          chapter_title: string
          companion_id: string
          generated_at: string
          id: string
          intro_line: string
          life_lesson: string
          lore_expansion: Json
          main_story: string
          next_hook: string
          stage: number
          tone_preference: string
          user_id: string
        }
        Insert: {
          story_metadata?: Json
          bond_moment: string
          chapter_title: string
          companion_id: string
          generated_at?: string
          id?: string
          intro_line: string
          life_lesson: string
          lore_expansion?: Json
          main_story: string
          next_hook: string
          stage: number
          tone_preference?: string
          user_id: string
        }
        Update: {
          story_metadata?: Json
          bond_moment?: string
          chapter_title?: string
          companion_id?: string
          generated_at?: string
          id?: string
          intro_line?: string
          life_lesson?: string
          lore_expansion?: Json
          main_story?: string
          next_hook?: string
          stage?: number
          tone_preference?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "companion_stories_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
        ]
      }
      companion_voice_templates: {
        Row: {
          bond_level_dialogue: Json | null
          care_critical_greetings: string[] | null
          care_high_greetings: string[] | null
          care_low_greetings: string[] | null
          care_medium_greetings: string[] | null
          concern_templates: string[] | null
          created_at: string | null
          encouragement_templates: string[] | null
          greeting_templates: string[] | null
          id: string
          path_greetings: Json | null
          personality_traits: string[]
          recovery_greetings: string[] | null
          scar_references: string[] | null
          species: string
          voice_style: string
        }
        Insert: {
          bond_level_dialogue?: Json | null
          care_critical_greetings?: string[] | null
          care_high_greetings?: string[] | null
          care_low_greetings?: string[] | null
          care_medium_greetings?: string[] | null
          concern_templates?: string[] | null
          created_at?: string | null
          encouragement_templates?: string[] | null
          greeting_templates?: string[] | null
          id?: string
          path_greetings?: Json | null
          personality_traits?: string[]
          recovery_greetings?: string[] | null
          scar_references?: string[] | null
          species: string
          voice_style: string
        }
        Update: {
          bond_level_dialogue?: Json | null
          care_critical_greetings?: string[] | null
          care_high_greetings?: string[] | null
          care_low_greetings?: string[] | null
          care_medium_greetings?: string[] | null
          concern_templates?: string[] | null
          created_at?: string | null
          encouragement_templates?: string[] | null
          greeting_templates?: string[] | null
          id?: string
          path_greetings?: Json | null
          personality_traits?: string[]
          recovery_greetings?: string[] | null
          scar_references?: string[] | null
          species?: string
          voice_style?: string
        }
        Relationships: []
      }
      contact_interactions: {
        Row: {
          contact_id: string
          created_at: string
          id: string
          interaction_type: string
          notes: string | null
          occurred_at: string
          summary: string
          user_id: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          id?: string
          interaction_type: string
          notes?: string | null
          occurred_at?: string
          summary: string
          user_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          id?: string
          interaction_type?: string
          notes?: string | null
          occurred_at?: string
          summary?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_interactions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_reminders: {
        Row: {
          contact_id: string
          created_at: string
          id: string
          reason: string | null
          reminder_at: string
          sent: boolean
          sent_at: string | null
          user_id: string
        }
        Insert: {
          contact_id: string
          created_at?: string
          id?: string
          reason?: string | null
          reminder_at: string
          sent?: boolean
          sent_at?: string | null
          user_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          id?: string
          reason?: string | null
          reminder_at?: string
          sent?: boolean
          sent_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_reminders_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          avatar_url: string | null
          company: string | null
          created_at: string
          email: string | null
          id: string
          is_favorite: boolean | null
          name: string
          notes: string | null
          phone: string | null
          role: string | null
          tags: string[] | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_favorite?: boolean | null
          name: string
          notes?: string | null
          phone?: string | null
          role?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_favorite?: boolean | null
          name?: string
          notes?: string | null
          phone?: string | null
          role?: string | null
          tags?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cosmic_codex_entries: {
        Row: {
          adversary_lore: string | null
          adversary_name: string
          adversary_theme: string
          created_at: string
          first_defeated_at: string
          id: string
          last_defeated_at: string
          times_defeated: number
          user_id: string
        }
        Insert: {
          adversary_lore?: string | null
          adversary_name: string
          adversary_theme: string
          created_at?: string
          first_defeated_at?: string
          id?: string
          last_defeated_at?: string
          times_defeated?: number
          user_id: string
        }
        Update: {
          adversary_lore?: string | null
          adversary_name?: string
          adversary_theme?: string
          created_at?: string
          first_defeated_at?: string
          id?: string
          last_defeated_at?: string
          times_defeated?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cosmic_codex_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cosmic_deep_dive_feedback: {
        Row: {
          created_at: string
          id: string
          placement: string
          resonates: boolean
          sign: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          placement: string
          resonates: boolean
          sign: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          placement?: string
          resonates?: boolean
          sign?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_check_ins: {
        Row: {
          check_in_date: string
          check_in_type: string
          completed_at: string | null
          created_at: string
          id: string
          intention: string | null
          mentor_response: string | null
          mood: string | null
          reflection: string | null
          user_id: string
        }
        Insert: {
          check_in_date?: string
          check_in_type: string
          completed_at?: string | null
          created_at?: string
          id?: string
          intention?: string | null
          mentor_response?: string | null
          mood?: string | null
          reflection?: string | null
          user_id: string
        }
        Update: {
          check_in_date?: string
          check_in_type?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          intention?: string | null
          mentor_response?: string | null
          mood?: string | null
          reflection?: string | null
          user_id?: string
        }
        Relationships: []
      }
      daily_messages: {
        Row: {
          audio_url: string | null
          category: string | null
          created_at: string | null
          date: string
          id: string
          mentor_id: string | null
          message_text: string
        }
        Insert: {
          audio_url?: string | null
          category?: string | null
          created_at?: string | null
          date?: string
          id?: string
          mentor_id?: string | null
          message_text: string
        }
        Update: {
          audio_url?: string | null
          category?: string | null
          created_at?: string | null
          date?: string
          id?: string
          mentor_id?: string | null
          message_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_messages_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_mission_threads: {
        Row: {
          adventure_state: Json
          calendar_evidence: Json
          calendar_summary: string | null
          companion_ack: string
          completed_at: string | null
          created_at: string
          id: string
          intention_key: string
          intention_label: string
          mission_date: string
          optional_task_ids: string[]
          optional_task_titles: string[]
          primary_task_duration_minutes: number | null
          primary_task_id: string | null
          primary_task_title: string
          reflected_at: string | null
          reflection_key: string | null
          reflection_label: string | null
          status: string
          suggested_window_label: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          adventure_state?: Json
          calendar_evidence?: Json
          calendar_summary?: string | null
          companion_ack: string
          completed_at?: string | null
          created_at?: string
          id?: string
          intention_key: string
          intention_label: string
          mission_date: string
          optional_task_ids?: string[]
          optional_task_titles?: string[]
          primary_task_duration_minutes?: number | null
          primary_task_id?: string | null
          primary_task_title: string
          reflected_at?: string | null
          reflection_key?: string | null
          reflection_label?: string | null
          status?: string
          suggested_window_label?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          adventure_state?: Json
          calendar_evidence?: Json
          calendar_summary?: string | null
          companion_ack?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          intention_key?: string
          intention_label?: string
          mission_date?: string
          optional_task_ids?: string[]
          optional_task_titles?: string[]
          primary_task_duration_minutes?: number | null
          primary_task_id?: string | null
          primary_task_title?: string
          reflected_at?: string | null
          reflection_key?: string | null
          reflection_label?: string | null
          status?: string
          suggested_window_label?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_mission_threads_primary_task_id_fkey"
            columns: ["primary_task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_missions: {
        Row: {
          auto_complete: boolean | null
          category: string | null
          chain_parent_id: string | null
          completed: boolean | null
          completed_at: string | null
          created_at: string | null
          difficulty: string | null
          id: string
          is_bonus: boolean | null
          mission_date: string
          mission_text: string
          mission_type: string
          progress_current: number | null
          progress_target: number | null
          user_id: string
          xp_reward: number
        }
        Insert: {
          auto_complete?: boolean | null
          category?: string | null
          chain_parent_id?: string | null
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          difficulty?: string | null
          id?: string
          is_bonus?: boolean | null
          mission_date?: string
          mission_text: string
          mission_type: string
          progress_current?: number | null
          progress_target?: number | null
          user_id: string
          xp_reward?: number
        }
        Update: {
          auto_complete?: boolean | null
          category?: string | null
          chain_parent_id?: string | null
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          difficulty?: string | null
          id?: string
          is_bonus?: boolean | null
          mission_date?: string
          mission_text?: string
          mission_type?: string
          progress_current?: number | null
          progress_target?: number | null
          user_id?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_missions_chain_parent_id_fkey"
            columns: ["chain_parent_id"]
            isOneToOne: false
            referencedRelation: "daily_missions"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_pep_talks: {
        Row: {
          content_status: string
          product_mode: string
          audio_url: string
          created_at: string
          emotional_triggers: string[]
          for_date: string
          id: string
          intensity: string
          mentor_slug: string
          script: string
          summary: string
          title: string
          topic_category: string
          transcript: Json | null
        }
        Insert: {
          content_status?: string
          product_mode?: string
          audio_url: string
          created_at?: string
          emotional_triggers?: string[]
          for_date: string
          id?: string
          intensity: string
          mentor_slug: string
          script: string
          summary: string
          title: string
          topic_category: string
          transcript?: Json | null
        }
        Update: {
          content_status?: string
          product_mode?: string
          audio_url?: string
          created_at?: string
          emotional_triggers?: string[]
          for_date?: string
          id?: string
          intensity?: string
          mentor_slug?: string
          script?: string
          summary?: string
          title?: string
          topic_category?: string
          transcript?: Json | null
        }
        Relationships: []
      }
      daily_plan_sessions: {
        Row: {
          created_at: string
          day_shape: string | null
          energy_level: string | null
          flex_time_hours: number | null
          generation_context: Json | null
          id: string
          plan_date: string
          protected_epics: Json | null
          protected_habits: Json | null
          tasks_generated: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          day_shape?: string | null
          energy_level?: string | null
          flex_time_hours?: number | null
          generation_context?: Json | null
          id?: string
          plan_date: string
          protected_epics?: Json | null
          protected_habits?: Json | null
          tasks_generated?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          day_shape?: string | null
          energy_level?: string | null
          flex_time_hours?: number | null
          generation_context?: Json | null
          id?: string
          plan_date?: string
          protected_epics?: Json | null
          protected_habits?: Json | null
          tasks_generated?: number | null
          user_id?: string
        }
        Relationships: []
      }
      daily_planning_preferences: {
        Row: {
          auto_protect_streaks: boolean | null
          cold_contact_threshold_days: number | null
          created_at: string | null
          default_day_shape: string | null
          default_energy_level: string | null
          default_flex_hours: number | null
          id: string
          include_relationship_tasks: boolean | null
          preferred_work_blocks: Json | null
          relationship_tasks_count: number | null
          updated_at: string | null
          user_id: string
          wake_time: string | null
          wind_down_time: string | null
        }
        Insert: {
          auto_protect_streaks?: boolean | null
          cold_contact_threshold_days?: number | null
          created_at?: string | null
          default_day_shape?: string | null
          default_energy_level?: string | null
          default_flex_hours?: number | null
          id?: string
          include_relationship_tasks?: boolean | null
          preferred_work_blocks?: Json | null
          relationship_tasks_count?: number | null
          updated_at?: string | null
          user_id: string
          wake_time?: string | null
          wind_down_time?: string | null
        }
        Update: {
          auto_protect_streaks?: boolean | null
          cold_contact_threshold_days?: number | null
          created_at?: string | null
          default_day_shape?: string | null
          default_energy_level?: string | null
          default_flex_hours?: number | null
          id?: string
          include_relationship_tasks?: boolean | null
          preferred_work_blocks?: Json | null
          relationship_tasks_count?: number | null
          updated_at?: string | null
          user_id?: string
          wake_time?: string | null
          wind_down_time?: string | null
        }
        Relationships: []
      }
      daily_planning_usage: {
        Row: {
          created_at: string
          last_used_at: string | null
          times_used: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          last_used_at?: string | null
          times_used?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_used_at?: string | null
          times_used?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_quotes: {
        Row: {
          created_at: string
          for_date: string
          id: string
          mentor_slug: string
          quote_id: string
        }
        Insert: {
          created_at?: string
          for_date: string
          id?: string
          mentor_slug: string
          quote_id: string
        }
        Update: {
          created_at?: string
          for_date?: string
          id?: string
          mentor_slug?: string
          quote_id?: string
        }
        Relationships: []
      }
      daily_tasks: {
        Row: {
          session_outcome: string | null
          actual_time_spent: number | null
          ai_generated: boolean | null
          auto_log_interaction: boolean | null
          block_type: string | null
          category: string | null
          completed: boolean | null
          completed_at: string | null
          contact_id: string | null
          context_id: string | null
          created_at: string | null
          difficulty: string | null
          deadline_at: string | null
	          energy_type: string | null
	          epic_id: string | null
	          excluded_from_planner_at: string | null
	          estimated_duration: number | null
          flexibility: string
          habit_source_id: string | null
          id: string
          image_url: string | null
          is_anchor: boolean | null
          is_bonus: boolean | null
          is_main_quest: boolean | null
          is_milestone: boolean | null
          is_recurring: boolean | null
          is_top_three: boolean | null
          location: string | null
          must_calendar_block: boolean
          notes: string | null
          parent_template_id: string | null
          priority: string | null
          recurrence_days: number[] | null
          recurrence_month_days: number[] | null
          recurrence_custom_period: string | null
          recurrence_end_date: string | null
          recurrence_pattern: string | null
          reminder_enabled: boolean | null
          reminder_minutes_before: number | null
          reminder_offsets_minutes: number[]
          reminder_sent: boolean | null
          reminder_sent_offsets_minutes: number[]
          schedule_timezone: string | null
          schedule_end_time: string | null
          session_series_anchor: string | null
          manual_series_id: string | null
          recurrence_override: boolean
          scheduled_time: string | null
          sort_order: number | null
          source: string | null
          start_notification_sent: boolean | null
          task_date: string | null
          task_text: string
          user_id: string
          xp_reward: number
        }
        Insert: {
          session_outcome?: string | null
          actual_time_spent?: number | null
          ai_generated?: boolean | null
          auto_log_interaction?: boolean | null
          block_type?: string | null
          category?: string | null
          completed?: boolean | null
          completed_at?: string | null
          contact_id?: string | null
          context_id?: string | null
          created_at?: string | null
          difficulty?: string | null
          deadline_at?: string | null
	          energy_type?: string | null
	          epic_id?: string | null
	          excluded_from_planner_at?: string | null
	          estimated_duration?: number | null
          flexibility?: string
          habit_source_id?: string | null
          id?: string
          image_url?: string | null
          is_anchor?: boolean | null
          is_bonus?: boolean | null
          is_main_quest?: boolean | null
          is_milestone?: boolean | null
          is_recurring?: boolean | null
          is_top_three?: boolean | null
          location?: string | null
          must_calendar_block?: boolean
          notes?: string | null
          parent_template_id?: string | null
          priority?: string | null
          recurrence_days?: number[] | null
          recurrence_month_days?: number[] | null
          recurrence_custom_period?: string | null
          recurrence_end_date?: string | null
          recurrence_pattern?: string | null
          reminder_enabled?: boolean | null
          reminder_minutes_before?: number | null
          reminder_offsets_minutes?: number[]
          reminder_sent?: boolean | null
          reminder_sent_offsets_minutes?: number[]
          schedule_timezone?: string | null
          schedule_end_time?: string | null
          session_series_anchor?: string | null
          manual_series_id?: string | null
          recurrence_override?: boolean
          scheduled_time?: string | null
          sort_order?: number | null
          source?: string | null
          start_notification_sent?: boolean | null
          task_date?: string | null
          task_text: string
          user_id: string
          xp_reward?: number
        }
        Update: {
          session_outcome?: string | null
          actual_time_spent?: number | null
          ai_generated?: boolean | null
          auto_log_interaction?: boolean | null
          block_type?: string | null
          category?: string | null
          completed?: boolean | null
          completed_at?: string | null
          contact_id?: string | null
          context_id?: string | null
          created_at?: string | null
          difficulty?: string | null
          deadline_at?: string | null
	          energy_type?: string | null
	          epic_id?: string | null
	          excluded_from_planner_at?: string | null
	          estimated_duration?: number | null
          flexibility?: string
          habit_source_id?: string | null
          id?: string
          image_url?: string | null
          is_anchor?: boolean | null
          is_bonus?: boolean | null
          is_main_quest?: boolean | null
          is_milestone?: boolean | null
          is_recurring?: boolean | null
          is_top_three?: boolean | null
          location?: string | null
          must_calendar_block?: boolean
          notes?: string | null
          parent_template_id?: string | null
          priority?: string | null
          recurrence_days?: number[] | null
          recurrence_month_days?: number[] | null
          recurrence_custom_period?: string | null
          recurrence_end_date?: string | null
          recurrence_pattern?: string | null
          reminder_enabled?: boolean | null
          reminder_minutes_before?: number | null
          reminder_offsets_minutes?: number[]
          reminder_sent?: boolean | null
          reminder_sent_offsets_minutes?: number[]
          schedule_timezone?: string | null
          schedule_end_time?: string | null
          session_series_anchor?: string | null
          manual_series_id?: string | null
          recurrence_override?: boolean
          scheduled_time?: string | null
          sort_order?: number | null
          source?: string | null
          start_notification_sent?: boolean | null
          task_date?: string | null
          task_text?: string
          user_id?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "daily_tasks_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_tasks_context_id_fkey"
            columns: ["context_id"]
            isOneToOne: false
            referencedRelation: "task_contexts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_tasks_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_tasks_habit_source_id_fkey"
            columns: ["habit_source_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_tasks_parent_template_id_fkey"
            columns: ["parent_template_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
	        ]
	      }
	      deleted_planner_entities: {
	        Row: {
	          created_at: string
	          deleted_at: string
	          entity_id: string | null
	          entity_type: string
	          id: string
	          metadata: Json
	          source: string | null
	          title: string | null
	          user_id: string
	        }
	        Insert: {
	          created_at?: string
	          deleted_at?: string
	          entity_id?: string | null
	          entity_type: string
	          id?: string
	          metadata?: Json
	          source?: string | null
	          title?: string | null
	          user_id: string
	        }
	        Update: {
	          created_at?: string
	          deleted_at?: string
	          entity_id?: string | null
	          entity_type?: string
	          id?: string
	          metadata?: Json
	          source?: string | null
	          title?: string | null
	          user_id?: string
	        }
	        Relationships: []
	      }
	      daily_wallpaper_assignments: {
        Row: {
          assignment_source: string
          created_at: string
          for_date: string
          id: string
          page_key: string
          updated_at: string
          wallpaper_asset_id: string
        }
        Insert: {
          assignment_source?: string
          created_at?: string
          for_date: string
          id?: string
          page_key: string
          updated_at?: string
          wallpaper_asset_id: string
        }
        Update: {
          assignment_source?: string
          created_at?: string
          for_date?: string
          id?: string
          page_key?: string
          updated_at?: string
          wallpaper_asset_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_wallpaper_assignments_wallpaper_asset_id_fkey"
            columns: ["wallpaper_asset_id"]
            isOneToOne: false
            referencedRelation: "wallpaper_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      downloads: {
        Row: {
          content_id: string
          content_type: string
          created_at: string | null
          id: string
          user_id: string
        }
        Insert: {
          content_id: string
          content_type: string
          created_at?: string | null
          id?: string
          user_id: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      epic_activity_feed: {
        Row: {
          activity_data: Json | null
          activity_type: string
          created_at: string
          epic_id: string
          id: string
          user_id: string
        }
        Insert: {
          activity_data?: Json | null
          activity_type: string
          created_at?: string
          epic_id: string
          id?: string
          user_id: string
        }
        Update: {
          activity_data?: Json | null
          activity_type?: string
          created_at?: string
          epic_id?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "epic_activity_feed_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      epic_discord_events: {
        Row: {
          epic_id: string
          event_data: Json
          event_type: string
          id: string
          posted_at: string
          webhook_response: string | null
        }
        Insert: {
          epic_id: string
          event_data?: Json
          event_type: string
          id?: string
          posted_at?: string
          webhook_response?: string | null
        }
        Update: {
          epic_id?: string
          event_data?: Json
          event_type?: string
          id?: string
          posted_at?: string
          webhook_response?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "epic_discord_events_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      epic_habits: {
        Row: {
          created_at: string | null
          epic_id: string
          habit_id: string
          id: string
        }
        Insert: {
          created_at?: string | null
          epic_id: string
          habit_id: string
          id?: string
        }
        Update: {
          created_at?: string | null
          epic_id?: string
          habit_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "epic_habits_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "epic_habits_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      epic_journey_paths: {
        Row: {
          created_at: string | null
          epic_id: string
          generated_at: string | null
          id: string
          image_url: string
          milestone_index: number
          prompt_context: Json | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          epic_id: string
          generated_at?: string | null
          id?: string
          image_url: string
          milestone_index?: number
          prompt_context?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          epic_id?: string
          generated_at?: string | null
          id?: string
          image_url?: string
          milestone_index?: number
          prompt_context?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "epic_journey_paths_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      epic_members: {
        Row: {
          epic_id: string
          id: string
          joined_at: string
          last_activity_at: string | null
          total_contribution: number
          user_id: string
        }
        Insert: {
          epic_id: string
          id?: string
          joined_at?: string
          last_activity_at?: string | null
          total_contribution?: number
          user_id: string
        }
        Update: {
          epic_id?: string
          id?: string
          joined_at?: string
          last_activity_at?: string | null
          total_contribution?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "epic_members_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "epic_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      epic_milestones: {
        Row: {
          done_when: string | null
          target_value: number | null
          current_value: number
          unit: string | null
          linked_habit_ids: string[]
          auto_complete: boolean
          measure_kind: string
          linked_task_ids: string[]
          helper_task_ids: string[]
          helper_habit_ids: string[]
          practice_instruction: string | null
          outcome_prompt_dismissed_at: string | null
          outcome_prompt_dismissed: boolean
          ritual_transition: string | null
          ritual_transition_request: string | null
          progress_weight: number
          sort_order: number | null
          chapter_number: number | null
          completed_at: string | null
          created_at: string | null
          description: string | null
          epic_id: string
          id: string
          is_postcard_milestone: boolean | null
          is_surfaced: boolean | null
          milestone_percent: number
          phase_name: string | null
          phase_order: number | null
          surfaced_at: string | null
          target_date: string | null
          task_id: string | null
          title: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          done_when?: string | null
          target_value?: number | null
          current_value?: number
          unit?: string | null
          linked_habit_ids?: string[]
          auto_complete?: boolean
          measure_kind?: string
          linked_task_ids?: string[]
          helper_task_ids?: string[]
          helper_habit_ids?: string[]
          practice_instruction?: string | null
          outcome_prompt_dismissed_at?: string | null
          outcome_prompt_dismissed?: boolean
          ritual_transition?: string | null
          ritual_transition_request?: string | null
          progress_weight?: number
          sort_order?: number | null
          chapter_number?: number | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          epic_id: string
          id?: string
          is_postcard_milestone?: boolean | null
          is_surfaced?: boolean | null
          milestone_percent: number
          phase_name?: string | null
          phase_order?: number | null
          surfaced_at?: string | null
          target_date?: string | null
          task_id?: string | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          done_when?: string | null
          target_value?: number | null
          current_value?: number
          unit?: string | null
          linked_habit_ids?: string[]
          auto_complete?: boolean
          measure_kind?: string
          linked_task_ids?: string[]
          helper_task_ids?: string[]
          helper_habit_ids?: string[]
          practice_instruction?: string | null
          outcome_prompt_dismissed_at?: string | null
          outcome_prompt_dismissed?: boolean
          ritual_transition?: string | null
          ritual_transition_request?: string | null
          progress_weight?: number
          sort_order?: number | null
          chapter_number?: number | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          epic_id?: string
          id?: string
          is_postcard_milestone?: boolean | null
          is_surfaced?: boolean | null
          milestone_percent?: number
          phase_name?: string | null
          phase_order?: number | null
          surfaced_at?: string | null
          target_date?: string | null
          task_id?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "epic_milestones_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "epic_milestones_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      epic_progress_log: {
        Row: {
          created_at: string | null
          date: string
          epic_id: string
          habits_completed: number | null
          habits_total: number | null
          id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          date?: string
          epic_id: string
          habits_completed?: number | null
          habits_total?: number | null
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          date?: string
          epic_id?: string
          habits_completed?: number | null
          habits_total?: number | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "epic_progress_log_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      epic_rewards: {
        Row: {
          adversary_theme: string | null
          created_at: string | null
          css_effect: Json | null
          description: string
          drop_weight: number | null
          id: string
          image_url: string | null
          name: string
          rarity: string
          reward_type: string
          story_type_slug: string | null
        }
        Insert: {
          adversary_theme?: string | null
          created_at?: string | null
          css_effect?: Json | null
          description: string
          drop_weight?: number | null
          id?: string
          image_url?: string | null
          name: string
          rarity: string
          reward_type: string
          story_type_slug?: string | null
        }
        Update: {
          adversary_theme?: string | null
          created_at?: string | null
          css_effect?: Json | null
          description?: string
          drop_weight?: number | null
          id?: string
          image_url?: string | null
          name?: string
          rarity?: string
          reward_type?: string
          story_type_slug?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "epic_rewards_story_type_slug_fkey"
            columns: ["story_type_slug"]
            isOneToOne: false
            referencedRelation: "epic_story_types"
            referencedColumns: ["slug"]
          },
        ]
      }
      epic_story_types: {
        Row: {
          base_chapters: number
          boss_lore_template: string | null
          boss_name_template: string
          boss_theme: string
          created_at: string | null
          description: string
          icon: string | null
          id: string
          name: string
          slug: string
        }
        Insert: {
          base_chapters?: number
          boss_lore_template?: string | null
          boss_name_template: string
          boss_theme: string
          created_at?: string | null
          description: string
          icon?: string | null
          id?: string
          name: string
          slug: string
        }
        Update: {
          base_chapters?: number
          boss_lore_template?: string | null
          boss_name_template?: string
          boss_theme?: string
          created_at?: string | null
          description?: string
          icon?: string | null
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      epic_templates: {
        Row: {
          badge_icon: string | null
          badge_name: string | null
          created_at: string | null
          description: string
          difficulty_tier: string
          habits: Json
          id: string
          is_featured: boolean | null
          name: string
          popularity_count: number | null
          target_days: number
          theme_color: string
        }
        Insert: {
          badge_icon?: string | null
          badge_name?: string | null
          created_at?: string | null
          description: string
          difficulty_tier?: string
          habits?: Json
          id?: string
          is_featured?: boolean | null
          name: string
          popularity_count?: number | null
          target_days?: number
          theme_color?: string
        }
        Update: {
          badge_icon?: string | null
          badge_name?: string | null
          created_at?: string | null
          description?: string
          difficulty_tier?: string
          habits?: Json
          id?: string
          is_featured?: boolean | null
          name?: string
          popularity_count?: number | null
          target_days?: number
          theme_color?: string
        }
        Relationships: []
      }
      epics: {
        Row: {
          manual_milestone_request: string | null
          book_title: string | null
          community_id: string | null
          completed_at: string | null
          created_at: string | null
          description: string | null
          discord_channel_id: string | null
          discord_invite_url: string | null
          discord_ready: boolean | null
          end_date: string | null
          id: string
          invite_code: string | null
          is_public: boolean | null
          progress_percentage: number | null
          start_date: string
          status: string
          story_seed: Json | null
          story_type_slug: string | null
          target_days: number
          theme_color: string | null
          title: string
          total_chapters: number | null
          updated_at: string | null
          user_id: string
          xp_reward: number
        }
        Insert: {
          manual_milestone_request?: string | null
          book_title?: string | null
          community_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          discord_channel_id?: string | null
          discord_invite_url?: string | null
          discord_ready?: boolean | null
          end_date?: string | null
          id?: string
          invite_code?: string | null
          is_public?: boolean | null
          progress_percentage?: number | null
          start_date?: string
          status?: string
          story_seed?: Json | null
          story_type_slug?: string | null
          target_days?: number
          theme_color?: string | null
          title: string
          total_chapters?: number | null
          updated_at?: string | null
          user_id: string
          xp_reward?: number
        }
        Update: {
          manual_milestone_request?: string | null
          book_title?: string | null
          community_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          discord_channel_id?: string | null
          discord_invite_url?: string | null
          discord_ready?: boolean | null
          end_date?: string | null
          id?: string
          invite_code?: string | null
          is_public?: boolean | null
          progress_percentage?: number | null
          start_date?: string
          status?: string
          story_seed?: Json | null
          story_type_slug?: string | null
          target_days?: number
          theme_color?: string | null
          title?: string
          total_chapters?: number | null
          updated_at?: string | null
          user_id?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "epics_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "epics_story_type_slug_fkey"
            columns: ["story_type_slug"]
            isOneToOne: false
            referencedRelation: "epic_story_types"
            referencedColumns: ["slug"]
          },
        ]
      }
      evening_reflections: {
        Row: {
          additional_reflection: string | null
          created_at: string
          gratitude: string | null
          id: string
          mentor_response: string | null
          mood: string
          reflection_date: string
          tomorrow_adjustment: string | null
          user_id: string
          wins: string | null
        }
        Insert: {
          additional_reflection?: string | null
          created_at?: string
          gratitude?: string | null
          id?: string
          mentor_response?: string | null
          mood: string
          reflection_date?: string
          tomorrow_adjustment?: string | null
          user_id: string
          wins?: string | null
        }
        Update: {
          additional_reflection?: string | null
          created_at?: string
          gratitude?: string | null
          id?: string
          mentor_response?: string | null
          mood?: string
          reflection_date?: string
          tomorrow_adjustment?: string | null
          user_id?: string
          wins?: string | null
        }
        Relationships: []
      }
      evolution_thresholds: {
        Row: {
          stage: number
          stage_name: string
          xp_required: number
        }
        Insert: {
          stage: number
          stage_name: string
          xp_required: number
        }
        Update: {
          stage?: number
          stage_name?: string
          xp_required?: number
        }
        Relationships: []
      }
      external_calendar_events: {
        Row: {
          color: string | null
          connection_id: string
          description: string | null
          end_time: string
          external_event_id: string
          id: string
          is_all_day: boolean | null
          location: string | null
          raw_data: Json | null
          source: string
          start_time: string
          synced_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          color?: string | null
          connection_id: string
          description?: string | null
          end_time: string
          external_event_id: string
          id?: string
          is_all_day?: boolean | null
          location?: string | null
          raw_data?: Json | null
          source: string
          start_time: string
          synced_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          color?: string | null
          connection_id?: string
          description?: string | null
          end_time?: string
          external_event_id?: string
          id?: string
          is_all_day?: boolean | null
          location?: string | null
          raw_data?: Json | null
          source?: string
          start_time?: string
          synced_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "external_calendar_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "user_calendar_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_user_settings: {
        Row: {
          created_at: string
          default_provider: string | null
          integration_visible: boolean
          nudge_dismissed_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          default_provider?: string | null
          integration_visible?: boolean
          nudge_dismissed_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_provider?: string | null
          integration_visible?: boolean
          nudge_dismissed_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          content_id: string
          content_type: string
          created_at: string | null
          id: string
          user_id: string
        }
        Insert: {
          content_id: string
          content_type: string
          created_at?: string | null
          id?: string
          user_id: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string | null
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      focus_sessions: {
        Row: {
          actual_duration: number | null
          completed_at: string | null
          created_at: string
          distractions_count: number | null
          duration_type: string
          id: string
          notes: string | null
          paused_at: string | null
          planned_duration: number
          started_at: string
          status: string | null
          task_id: string | null
          user_id: string
          xp_earned: number | null
        }
        Insert: {
          actual_duration?: number | null
          completed_at?: string | null
          created_at?: string
          distractions_count?: number | null
          duration_type: string
          id?: string
          notes?: string | null
          paused_at?: string | null
          planned_duration: number
          started_at?: string
          status?: string | null
          task_id?: string | null
          user_id: string
          xp_earned?: number | null
        }
        Update: {
          actual_duration?: number | null
          completed_at?: string | null
          created_at?: string
          distractions_count?: number | null
          duration_type?: string
          id?: string
          notes?: string | null
          paused_at?: string | null
          planned_duration?: number
          started_at?: string
          status?: string | null
          task_id?: string | null
          user_id?: string
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "focus_sessions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_artifact_unlocks: {
        Row: {
          artifact_id: string
          community_id: string | null
          epic_id: string | null
          id: string
          unlocked_at: string
          unlocked_by: string
        }
        Insert: {
          artifact_id: string
          community_id?: string | null
          epic_id?: string | null
          id?: string
          unlocked_at?: string
          unlocked_by: string
        }
        Update: {
          artifact_id?: string
          community_id?: string | null
          epic_id?: string | null
          id?: string
          unlocked_at?: string
          unlocked_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_artifact_unlocks_artifact_id_fkey"
            columns: ["artifact_id"]
            isOneToOne: false
            referencedRelation: "guild_artifacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_artifact_unlocks_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_artifact_unlocks_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_artifact_unlocks_unlocked_by_fkey"
            columns: ["unlocked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_artifacts: {
        Row: {
          artifact_type: string
          created_at: string
          css_effect: Json | null
          description: string
          icon: string
          id: string
          image_url: string | null
          name: string
          rarity: string
          unlock_requirement_type: string
          unlock_requirement_value: number
        }
        Insert: {
          artifact_type: string
          created_at?: string
          css_effect?: Json | null
          description: string
          icon: string
          id?: string
          image_url?: string | null
          name: string
          rarity?: string
          unlock_requirement_type: string
          unlock_requirement_value: number
        }
        Update: {
          artifact_type?: string
          created_at?: string
          css_effect?: Json | null
          description?: string
          icon?: string
          id?: string
          image_url?: string | null
          name?: string
          rarity?: string
          unlock_requirement_type?: string
          unlock_requirement_value?: number
        }
        Relationships: []
      }
      guild_blessing_charges: {
        Row: {
          charges_remaining: number
          created_at: string
          id: string
          last_refresh_at: string
          max_charges: number
          user_id: string
        }
        Insert: {
          charges_remaining?: number
          created_at?: string
          id?: string
          last_refresh_at?: string
          max_charges?: number
          user_id: string
        }
        Update: {
          charges_remaining?: number
          created_at?: string
          id?: string
          last_refresh_at?: string
          max_charges?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_blessing_charges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_blessing_types: {
        Row: {
          created_at: string
          description: string
          effect_duration_hours: number
          effect_type: string
          effect_value: number
          icon: string
          id: string
          name: string
          rarity: string
          theme_color: string
        }
        Insert: {
          created_at?: string
          description: string
          effect_duration_hours?: number
          effect_type: string
          effect_value?: number
          icon: string
          id?: string
          name: string
          rarity?: string
          theme_color?: string
        }
        Update: {
          created_at?: string
          description?: string
          effect_duration_hours?: number
          effect_type?: string
          effect_value?: number
          icon?: string
          id?: string
          name?: string
          rarity?: string
          theme_color?: string
        }
        Relationships: []
      }
      guild_blessings: {
        Row: {
          blessing_type_id: string
          community_id: string | null
          created_at: string
          epic_id: string | null
          expires_at: string
          id: string
          is_active: boolean
          message: string | null
          recipient_id: string
          sender_id: string
        }
        Insert: {
          blessing_type_id: string
          community_id?: string | null
          created_at?: string
          epic_id?: string | null
          expires_at: string
          id?: string
          is_active?: boolean
          message?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          blessing_type_id?: string
          community_id?: string | null
          created_at?: string
          epic_id?: string | null
          expires_at?: string
          id?: string
          is_active?: boolean
          message?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_blessings_blessing_type_id_fkey"
            columns: ["blessing_type_id"]
            isOneToOne: false
            referencedRelation: "guild_blessing_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_blessings_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_blessings_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_blessings_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_blessings_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_boss_damage_log: {
        Row: {
          created_at: string
          damage_amount: number
          damage_source: string
          encounter_id: string
          id: string
          is_killing_blow: boolean
          source_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          damage_amount: number
          damage_source: string
          encounter_id: string
          id?: string
          is_killing_blow?: boolean
          source_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          damage_amount?: number
          damage_source?: string
          encounter_id?: string
          id?: string
          is_killing_blow?: boolean
          source_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_boss_damage_log_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "guild_boss_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_boss_damage_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_boss_encounters: {
        Row: {
          boss_image_url: string | null
          boss_lore: string | null
          boss_name: string
          boss_tier: string
          boss_title: string | null
          community_id: string | null
          created_at: string
          current_hp: number
          defeated_at: string | null
          epic_id: string | null
          expires_at: string
          id: string
          max_hp: number
          spawned_at: string
          status: string
          xp_reward: number
        }
        Insert: {
          boss_image_url?: string | null
          boss_lore?: string | null
          boss_name: string
          boss_tier?: string
          boss_title?: string | null
          community_id?: string | null
          created_at?: string
          current_hp?: number
          defeated_at?: string | null
          epic_id?: string | null
          expires_at: string
          id?: string
          max_hp?: number
          spawned_at?: string
          status?: string
          xp_reward?: number
        }
        Update: {
          boss_image_url?: string | null
          boss_lore?: string | null
          boss_name?: string
          boss_tier?: string
          boss_title?: string | null
          community_id?: string | null
          created_at?: string
          current_hp?: number
          defeated_at?: string | null
          epic_id?: string | null
          expires_at?: string
          id?: string
          max_hp?: number
          spawned_at?: string
          status?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "guild_boss_encounters_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_boss_encounters_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_legends: {
        Row: {
          community_id: string | null
          description: string
          epic_id: string | null
          hero_ids: string[]
          icon: string
          id: string
          legend_type: string
          metadata: Json | null
          recorded_at: string
          title: string
        }
        Insert: {
          community_id?: string | null
          description: string
          epic_id?: string | null
          hero_ids?: string[]
          icon: string
          id?: string
          legend_type: string
          metadata?: Json | null
          recorded_at?: string
          title: string
        }
        Update: {
          community_id?: string | null
          description?: string
          epic_id?: string | null
          hero_ids?: string[]
          icon?: string
          id?: string
          legend_type?: string
          metadata?: Json | null
          recorded_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_legends_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_legends_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_member_titles: {
        Row: {
          community_id: string | null
          earned_at: string
          epic_id: string | null
          id: string
          is_active: boolean
          title_id: string
          user_id: string
        }
        Insert: {
          community_id?: string | null
          earned_at?: string
          epic_id?: string | null
          id?: string
          is_active?: boolean
          title_id: string
          user_id: string
        }
        Update: {
          community_id?: string | null
          earned_at?: string
          epic_id?: string | null
          id?: string
          is_active?: boolean
          title_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_member_titles_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_member_titles_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_member_titles_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "guild_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_member_titles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_prophecies: {
        Row: {
          community_id: string | null
          created_at: string
          epic_id: string | null
          expires_at: string
          fulfilled_at: string | null
          id: string
          is_fulfilled: boolean
          prophecy_text: string
          prophecy_type: string
          prophet_id: string
          subject_id: string
          target_value: number | null
          xp_reward: number
        }
        Insert: {
          community_id?: string | null
          created_at?: string
          epic_id?: string | null
          expires_at: string
          fulfilled_at?: string | null
          id?: string
          is_fulfilled?: boolean
          prophecy_text: string
          prophecy_type: string
          prophet_id: string
          subject_id: string
          target_value?: number | null
          xp_reward?: number
        }
        Update: {
          community_id?: string | null
          created_at?: string
          epic_id?: string | null
          expires_at?: string
          fulfilled_at?: string | null
          id?: string
          is_fulfilled?: boolean
          prophecy_text?: string
          prophecy_type?: string
          prophet_id?: string
          subject_id?: string
          target_value?: number | null
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "guild_prophecies_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_prophecies_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_prophecies_prophet_id_fkey"
            columns: ["prophet_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_prophecies_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_raid_scores: {
        Row: {
          bosses_defeated: number
          community_id: string | null
          epic_id: string | null
          id: string
          members_active: number
          rank: number | null
          season_id: string
          total_damage_dealt: number
          total_score: number
          updated_at: string
        }
        Insert: {
          bosses_defeated?: number
          community_id?: string | null
          epic_id?: string | null
          id?: string
          members_active?: number
          rank?: number | null
          season_id: string
          total_damage_dealt?: number
          total_score?: number
          updated_at?: string
        }
        Update: {
          bosses_defeated?: number
          community_id?: string | null
          epic_id?: string | null
          id?: string
          members_active?: number
          rank?: number | null
          season_id?: string
          total_damage_dealt?: number
          total_score?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_raid_scores_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_raid_scores_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_raid_scores_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "guild_raid_seasons"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_raid_seasons: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          is_active: boolean
          name: string
          rewards: Json | null
          starts_at: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          is_active?: boolean
          name: string
          rewards?: Json | null
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          name?: string
          rewards?: Json | null
          starts_at?: string
        }
        Relationships: []
      }
      guild_ritual_attendance: {
        Row: {
          attended_at: string
          id: string
          ritual_date: string
          ritual_id: string
          user_id: string
        }
        Insert: {
          attended_at?: string
          id?: string
          ritual_date?: string
          ritual_id: string
          user_id: string
        }
        Update: {
          attended_at?: string
          id?: string
          ritual_date?: string
          ritual_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_ritual_attendance_ritual_id_fkey"
            columns: ["ritual_id"]
            isOneToOne: false
            referencedRelation: "guild_rituals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_ritual_attendance_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_rituals: {
        Row: {
          community_id: string | null
          created_at: string
          created_by: string
          description: string | null
          epic_id: string | null
          id: string
          is_active: boolean
          name: string
          ritual_type: string
          scheduled_days: number[]
          scheduled_time: string
        }
        Insert: {
          community_id?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          epic_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          ritual_type: string
          scheduled_days?: number[]
          scheduled_time: string
        }
        Update: {
          community_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          epic_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          ritual_type?: string
          scheduled_days?: number[]
          scheduled_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_rituals_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_rituals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_rituals_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_rivalries: {
        Row: {
          community_id: string | null
          created_at: string | null
          epic_id: string | null
          id: string
          rival_id: string
          user_id: string
        }
        Insert: {
          community_id?: string | null
          created_at?: string | null
          epic_id?: string | null
          id?: string
          rival_id: string
          user_id: string
        }
        Update: {
          community_id?: string | null
          created_at?: string | null
          epic_id?: string | null
          id?: string
          rival_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_rivalries_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_rivalries_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_rivalries_rival_id_fkey"
            columns: ["rival_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_rivalries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_shouts: {
        Row: {
          community_id: string | null
          created_at: string | null
          epic_id: string | null
          id: string
          is_read: boolean | null
          message_key: string
          recipient_id: string
          sender_id: string
          shout_type: string
        }
        Insert: {
          community_id?: string | null
          created_at?: string | null
          epic_id?: string | null
          id?: string
          is_read?: boolean | null
          message_key: string
          recipient_id: string
          sender_id: string
          shout_type: string
        }
        Update: {
          community_id?: string | null
          created_at?: string | null
          epic_id?: string | null
          id?: string
          is_read?: boolean | null
          message_key?: string
          recipient_id?: string
          sender_id?: string
          shout_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_shouts_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_shouts_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_shouts_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_shouts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_stories: {
        Row: {
          bond_lesson: string
          chapter_number: number
          chapter_title: string
          climax_moment: string
          community_id: string | null
          companion_spotlights: Json
          created_at: string | null
          epic_id: string
          generated_at: string | null
          id: string
          intro_line: string
          main_story: string
          next_hook: string | null
          trigger_type: string
        }
        Insert: {
          bond_lesson: string
          chapter_number?: number
          chapter_title: string
          climax_moment: string
          community_id?: string | null
          companion_spotlights?: Json
          created_at?: string | null
          epic_id: string
          generated_at?: string | null
          id?: string
          intro_line: string
          main_story: string
          next_hook?: string | null
          trigger_type: string
        }
        Update: {
          bond_lesson?: string
          chapter_number?: number
          chapter_title?: string
          climax_moment?: string
          community_id?: string | null
          companion_spotlights?: Json
          created_at?: string | null
          epic_id?: string
          generated_at?: string | null
          id?: string
          intro_line?: string
          main_story?: string
          next_hook?: string | null
          trigger_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_stories_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_stories_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_story_reads: {
        Row: {
          id: string
          read_at: string
          story_id: string
          user_id: string
        }
        Insert: {
          id?: string
          read_at?: string
          story_id: string
          user_id: string
        }
        Update: {
          id?: string
          read_at?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_story_reads_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "guild_stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_story_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_titles: {
        Row: {
          created_at: string
          description: string
          icon: string
          id: string
          name: string
          rarity: string
          requirement_type: string
          requirement_value: number
          theme_color: string
        }
        Insert: {
          created_at?: string
          description: string
          icon: string
          id?: string
          name: string
          rarity?: string
          requirement_type: string
          requirement_value: number
          theme_color?: string
        }
        Update: {
          created_at?: string
          description?: string
          icon?: string
          id?: string
          name?: string
          rarity?: string
          requirement_type?: string
          requirement_value?: number
          theme_color?: string
        }
        Relationships: []
      }
      habit_completions: {
        Row: {
          completed_at: string | null
          date: string
          habit_id: string | null
          id: string
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          date?: string
          habit_id?: string | null
          id?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          date?: string
          habit_id?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_completions_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          category: string | null
          created_at: string | null
          current_streak: number | null
          custom_days: number[] | null
          custom_month_days: number[] | null
          description: string | null
          difficulty: string | null
          estimated_minutes: number | null
          frequency: string
          id: string
          is_active: boolean | null
          longest_streak: number | null
          preferred_time: string | null
          reminder_enabled: boolean | null
          reminder_last_sent_for_date: string | null
          reminder_minutes_before: number | null
          reminder_sent_today: boolean | null
          sort_order: number | null
          title: string
          user_id: string
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          current_streak?: number | null
          custom_days?: number[] | null
          custom_month_days?: number[] | null
          description?: string | null
          difficulty?: string | null
          estimated_minutes?: number | null
          frequency: string
          id?: string
          is_active?: boolean | null
          longest_streak?: number | null
          preferred_time?: string | null
          reminder_enabled?: boolean | null
          reminder_last_sent_for_date?: string | null
          reminder_minutes_before?: number | null
          reminder_sent_today?: boolean | null
          sort_order?: number | null
          title: string
          user_id: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          current_streak?: number | null
          custom_days?: number[] | null
          custom_month_days?: number[] | null
          description?: string | null
          difficulty?: string | null
          estimated_minutes?: number | null
          frequency?: string
          id?: string
          is_active?: boolean | null
          longest_streak?: number | null
          preferred_time?: string | null
          reminder_enabled?: boolean | null
          reminder_last_sent_for_date?: string | null
          reminder_minutes_before?: number | null
          reminder_sent_today?: boolean | null
          sort_order?: number | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      hero_slides: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          media_type: string | null
          media_url: string | null
          mentor_id: string | null
          position: number | null
          text: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          media_type?: string | null
          media_url?: string | null
          mentor_id?: string | null
          position?: number | null
          text: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          media_type?: string | null
          media_url?: string | null
          mentor_id?: string | null
          position?: number | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "hero_slides_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      influencer_creation_log: {
        Row: {
          created_at: string | null
          email: string
          id: string
          ip_address: string
          request_type: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          id?: string
          ip_address: string
          request_type?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          id?: string
          ip_address?: string
          request_type?: string | null
        }
        Relationships: []
      }
      journey_phases: {
        Row: {
          created_at: string
          description: string | null
          end_date: string
          epic_id: string
          id: string
          is_active: boolean | null
          name: string
          phase_order: number
          start_date: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          end_date: string
          epic_id: string
          id?: string
          is_active?: boolean | null
          name: string
          phase_order?: number
          start_date: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          end_date?: string
          epic_id?: string
          id?: string
          is_active?: boolean | null
          name?: string
          phase_order?: number
          start_date?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journey_phases_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_mentors: {
        Row: {
          created_at: string | null
          id: string
          lesson_id: string | null
          mentor_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          lesson_id?: string | null
          mentor_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          lesson_id?: string | null
          mentor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lesson_mentors_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_mentors_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          created_at: string | null
          id: string
          lesson_id: string | null
          user_id: string
        }
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          lesson_id?: string | null
          user_id: string
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          lesson_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          audio_url: string | null
          category: string | null
          content: string
          created_at: string | null
          description: string
          id: string
          is_premium: boolean | null
          lesson_number: number | null
          mentor_id: string | null
          title: string
          total_lessons: number | null
        }
        Insert: {
          audio_url?: string | null
          category?: string | null
          content: string
          created_at?: string | null
          description: string
          id?: string
          is_premium?: boolean | null
          lesson_number?: number | null
          mentor_id?: string | null
          title: string
          total_lessons?: number | null
        }
        Update: {
          audio_url?: string | null
          category?: string | null
          content?: string
          created_at?: string | null
          description?: string
          id?: string
          is_premium?: boolean | null
          lesson_number?: number | null
          mentor_id?: string | null
          title?: string
          total_lessons?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_chat_feedback: {
        Row: {
          created_at: string | null
          feedback_type: string
          id: string
          message_content: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          feedback_type: string
          id?: string
          message_content?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          feedback_type?: string
          id?: string
          message_content?: string | null
          user_id?: string
        }
        Relationships: []
      }
      mentor_chats: {
        Row: {
          content: string
          created_at: string | null
          id: string
          mentor_id: string | null
          role: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mentor_chats_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_nudges: {
        Row: {
          context: Json | null
          created_at: string
          delivered_at: string | null
          dismissed_at: string | null
          id: string
          message: string
          nudge_type: string
          push_sent_at: string | null
          read_at: string | null
          user_id: string
          voice_url: string | null
        }
        Insert: {
          context?: Json | null
          created_at?: string
          delivered_at?: string | null
          dismissed_at?: string | null
          id?: string
          message: string
          nudge_type: string
          push_sent_at?: string | null
          read_at?: string | null
          user_id: string
          voice_url?: string | null
        }
        Update: {
          context?: Json | null
          created_at?: string
          delivered_at?: string | null
          dismissed_at?: string | null
          id?: string
          message?: string
          nudge_type?: string
          push_sent_at?: string | null
          read_at?: string | null
          user_id?: string
          voice_url?: string | null
        }
        Relationships: []
      }
      mentor_story_relationship: {
        Row: {
          created_at: string | null
          current_since: string | null
          id: string
          key_moments: string[] | null
          mentor_id: string | null
          mentor_transitions: Json | null
          trust_level: number | null
          updated_at: string | null
          user_id: string
          wisdom_shared: string[] | null
        }
        Insert: {
          created_at?: string | null
          current_since?: string | null
          id?: string
          key_moments?: string[] | null
          mentor_id?: string | null
          mentor_transitions?: Json | null
          trust_level?: number | null
          updated_at?: string | null
          user_id: string
          wisdom_shared?: string[] | null
        }
        Update: {
          created_at?: string | null
          current_since?: string | null
          id?: string
          key_moments?: string[] | null
          mentor_id?: string | null
          mentor_transitions?: Json | null
          trust_level?: number | null
          updated_at?: string | null
          user_id?: string
          wisdom_shared?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "mentor_story_relationship_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      mentors: {
        Row: {
          archetype: string | null
          avatar_url: string | null
          created_at: string
          description: string
          gender_energy: string | null
          id: string
          identity_description: string | null
          intensity_level: string | null
          is_active: boolean | null
          mentor_type: string
          name: string
          primary_color: string | null
          short_title: string | null
          signature_line: string | null
          slug: string | null
          style: string | null
          style_description: string | null
          tags: string[]
          target_user: string | null
          target_user_type: string | null
          theme_config: Json | null
          themes: string[] | null
          tone_description: string
          voice_style: string
          welcome_message: string | null
        }
        Insert: {
          archetype?: string | null
          avatar_url?: string | null
          created_at?: string
          description: string
          gender_energy?: string | null
          id?: string
          identity_description?: string | null
          intensity_level?: string | null
          is_active?: boolean | null
          mentor_type: string
          name: string
          primary_color?: string | null
          short_title?: string | null
          signature_line?: string | null
          slug?: string | null
          style?: string | null
          style_description?: string | null
          tags?: string[]
          target_user?: string | null
          target_user_type?: string | null
          theme_config?: Json | null
          themes?: string[] | null
          tone_description: string
          voice_style: string
          welcome_message?: string | null
        }
        Update: {
          archetype?: string | null
          avatar_url?: string | null
          created_at?: string
          description?: string
          gender_energy?: string | null
          id?: string
          identity_description?: string | null
          intensity_level?: string | null
          is_active?: boolean | null
          mentor_type?: string
          name?: string
          primary_color?: string | null
          short_title?: string | null
          signature_line?: string | null
          slug?: string | null
          style?: string | null
          style_description?: string | null
          tags?: string[]
          target_user?: string | null
          target_user_type?: string | null
          theme_config?: Json | null
          themes?: string[] | null
          tone_description?: string
          voice_style?: string
          welcome_message?: string | null
        }
        Relationships: []
      }
      mood_logs: {
        Row: {
          created_at: string
          id: string
          mood: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          mood: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mood?: string
          user_id?: string
        }
        Relationships: []
      }
      morning_briefings: {
        Row: {
          action_prompt: string | null
          briefing_date: string
          content: string
          created_at: string
          data_snapshot: Json | null
          dismissed_at: string | null
          id: string
          inferred_goals: Json | null
          mentor_id: string | null
          todays_focus: string | null
          user_id: string
          viewed_at: string | null
        }
        Insert: {
          action_prompt?: string | null
          briefing_date?: string
          content: string
          created_at?: string
          data_snapshot?: Json | null
          dismissed_at?: string | null
          id?: string
          inferred_goals?: Json | null
          mentor_id?: string | null
          todays_focus?: string | null
          user_id: string
          viewed_at?: string | null
        }
        Update: {
          action_prompt?: string | null
          briefing_date?: string
          content?: string
          created_at?: string
          data_snapshot?: Json | null
          dismissed_at?: string | null
          id?: string
          inferred_goals?: Json | null
          mentor_id?: string | null
          todays_focus?: string | null
          user_id?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "morning_briefings_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "morning_briefings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      muted_guild_users: {
        Row: {
          epic_id: string | null
          id: string
          muted_at: string
          muted_user_id: string
          user_id: string
        }
        Insert: {
          epic_id?: string | null
          id?: string
          muted_at?: string
          muted_user_id: string
          user_id: string
        }
        Update: {
          epic_id?: string | null
          id?: string
          muted_at?: string
          muted_user_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "muted_guild_users_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "muted_guild_users_muted_user_id_fkey"
            columns: ["muted_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "muted_guild_users_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_history: {
        Row: {
          amount: number
          apple_original_transaction_id: string | null
          created_at: string | null
          currency: string | null
          failure_reason: string | null
          id: string
          metadata: Json
          status: string
          stripe_invoice_id: string | null
          stripe_payment_intent_id: string | null
          subscription_id: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          amount: number
          apple_original_transaction_id?: string | null
          created_at?: string | null
          currency?: string | null
          failure_reason?: string | null
          id?: string
          metadata?: Json
          status: string
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          subscription_id?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          apple_original_transaction_id?: string | null
          created_at?: string | null
          currency?: string | null
          failure_reason?: string | null
          id?: string
          metadata?: Json
          status?: string
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          subscription_id?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_history_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      pep_talk_mentors: {
        Row: {
          created_at: string | null
          id: string
          mentor_id: string | null
          pep_talk_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          pep_talk_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          pep_talk_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pep_talk_mentors_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pep_talk_mentors_pep_talk_id_fkey"
            columns: ["pep_talk_id"]
            isOneToOne: false
            referencedRelation: "pep_talks"
            referencedColumns: ["id"]
          },
        ]
      }
      pep_talks: {
        Row: {
          content_status: string
          product_mode: string
          audio_url: string
          category: string
          created_at: string
          description: string
          emotional_triggers: string[] | null
          for_date: string | null
          id: string
          intensity: string | null
          is_featured: boolean
          is_premium: boolean | null
          mentor_id: string | null
          mentor_slug: string | null
          quote: string
          source: string | null
          tags: string[] | null
          title: string
          topic_category: string[] | null
          transcript: Json | null
        }
        Insert: {
          content_status?: string
          product_mode?: string
          audio_url: string
          category: string
          created_at?: string
          description: string
          emotional_triggers?: string[] | null
          for_date?: string | null
          id?: string
          intensity?: string | null
          is_featured?: boolean
          is_premium?: boolean | null
          mentor_id?: string | null
          mentor_slug?: string | null
          quote: string
          source?: string | null
          tags?: string[] | null
          title: string
          topic_category?: string[] | null
          transcript?: Json | null
        }
        Update: {
          content_status?: string
          product_mode?: string
          audio_url?: string
          category?: string
          created_at?: string
          description?: string
          emotional_triggers?: string[] | null
          for_date?: string | null
          id?: string
          intensity?: string | null
          is_featured?: boolean
          is_premium?: boolean | null
          mentor_id?: string | null
          mentor_slug?: string | null
          quote?: string
          source?: string | null
          tags?: string[] | null
          title?: string
          topic_category?: string[] | null
          transcript?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "pep_talks_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      planner_events: {
        Row: {
          epic_id: string | null
          event_type: string
          id: string
          occurred_at: string
          payload: Json
          planner_session_id: string | null
          proposal_id: string | null
          source: string
          task_id: string | null
          user_id: string
        }
        Insert: {
          epic_id?: string | null
          event_type: string
          id?: string
          occurred_at?: string
          payload?: Json
          planner_session_id?: string | null
          proposal_id?: string | null
          source?: string
          task_id?: string | null
          user_id: string
        }
        Update: {
          epic_id?: string | null
          event_type?: string
          id?: string
          occurred_at?: string
          payload?: Json
          planner_session_id?: string | null
          proposal_id?: string | null
          source?: string
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "planner_events_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "planner_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_quest_templates: {
        Row: {
          created_at: string
          difficulty: string
          estimated_duration: number | null
          id: string
          normalized_title: string
          notes: string | null
          source_common_template_id: string | null
          subtasks: string[]
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          difficulty: string
          estimated_duration?: number | null
          id?: string
          normalized_title: string
          notes?: string | null
          source_common_template_id?: string | null
          subtasks?: string[]
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty?: string
          estimated_duration?: number | null
          id?: string
          normalized_title?: string
          notes?: string | null
          source_common_template_id?: string | null
          subtasks?: string[]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      playlist_items: {
        Row: {
          content_id: string
          content_type: string
          created_at: string | null
          id: string
          playlist_id: string
          position: number | null
        }
        Insert: {
          content_id: string
          content_type: string
          created_at?: string | null
          id?: string
          playlist_id: string
          position?: number | null
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string | null
          id?: string
          playlist_id?: string
          position?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "playlist_items_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      playlists: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          is_premium: boolean | null
          mentor_id: string | null
          tags: string[] | null
          title: string
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_premium?: boolean | null
          mentor_id?: string | null
          tags?: string[] | null
          title: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_premium?: boolean | null
          mentor_id?: string | null
          tags?: string[] | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "playlists_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      productivity_stats: {
        Row: {
          created_at: string
          focus_sessions_completed: number | null
          id: string
          most_productive_context: string | null
          peak_hour: number | null
          productivity_score: number | null
          stat_date: string
          streak_maintained: boolean | null
          subtasks_completed: number | null
          tasks_completed: number | null
          tasks_created: number | null
          top_three_completed: number | null
          total_focus_minutes: number | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          focus_sessions_completed?: number | null
          id?: string
          most_productive_context?: string | null
          peak_hour?: number | null
          productivity_score?: number | null
          stat_date?: string
          streak_maintained?: boolean | null
          subtasks_completed?: number | null
          tasks_completed?: number | null
          tasks_created?: number | null
          top_three_completed?: number | null
          total_focus_minutes?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          focus_sessions_completed?: number | null
          id?: string
          most_productive_context?: string | null
          peak_hour?: number | null
          productivity_score?: number | null
          stat_date?: string
          streak_maintained?: boolean | null
          subtasks_completed?: number | null
          tasks_completed?: number | null
          tasks_created?: number | null
          top_three_completed?: number | null
          total_focus_minutes?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "productivity_stats_most_productive_context_fkey"
            columns: ["most_productive_context"]
            isOneToOne: false
            referencedRelation: "task_contexts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          astral_encounters_enabled: boolean | null
          birth_location: string | null
          birth_time: string | null
          birthdate: string | null
          completed_tasks_stay_in_place: boolean | null
          cosmic_profile_generated_at: string | null
          created_at: string | null
          current_habit_streak: number | null
          daily_push_enabled: boolean | null
          daily_push_time: string | null
          daily_push_window: string | null
          daily_quote_push_enabled: boolean | null
          daily_quote_push_time: string | null
          daily_quote_push_window: string | null
          email: string | null
          faction: string | null
          checkin_reminders_enabled: boolean
          habit_reminders_enabled: boolean | null
          id: string
          last_encounter_quest_count: number | null
          last_streak_freeze_used: string | null
          last_weekly_encounter: string | null
          life_status: string
          life_status_expires_at: string | null
          life_status_set_at: string | null
          longest_habit_streak: number | null
          mars_sign: string | null
          mercury_sign: string | null
          moon_sign: string | null
          next_encounter_quest_count: number | null
          onboarding_completed: boolean | null
          onboarding_data: Json | null
          onboarding_step: string | null
          paypal_email: string | null
          preferences: Json | null
          readable_quest_cards_enabled: boolean | null
          referral_code: string | null
          referral_count: number | null
          referred_by: string | null
          referred_by_code: string | null
          rising_sign: string | null
          selected_mentor_id: string | null
          stat_mode: string
          stats_enabled: boolean
          streak_at_risk: boolean | null
          streak_at_risk_since: string | null
          streak_freezes_available: number | null
          streak_freezes_reset_at: string | null
          quest_suggestion_names: boolean
          quest_suggestion_limit: number
          task_reminders_enabled: boolean | null
          timezone: string | null
          total_quests_completed: number | null
          updated_at: string | null
          venus_sign: string | null
          zodiac_sign: string | null
        }
        Insert: {
          astral_encounters_enabled?: boolean | null
          birth_location?: string | null
          birth_time?: string | null
          birthdate?: string | null
          completed_tasks_stay_in_place?: boolean | null
          cosmic_profile_generated_at?: string | null
          created_at?: string | null
          current_habit_streak?: number | null
          daily_push_enabled?: boolean | null
          daily_push_time?: string | null
          daily_push_window?: string | null
          daily_quote_push_enabled?: boolean | null
          daily_quote_push_time?: string | null
          daily_quote_push_window?: string | null
          email?: string | null
          faction?: string | null
          checkin_reminders_enabled?: boolean
          habit_reminders_enabled?: boolean | null
          id: string
          last_encounter_quest_count?: number | null
          last_streak_freeze_used?: string | null
          last_weekly_encounter?: string | null
          life_status?: string
          life_status_expires_at?: string | null
          life_status_set_at?: string | null
          longest_habit_streak?: number | null
          mars_sign?: string | null
          mercury_sign?: string | null
          moon_sign?: string | null
          next_encounter_quest_count?: number | null
          onboarding_completed?: boolean | null
          onboarding_data?: Json | null
          onboarding_step?: string | null
          paypal_email?: string | null
          preferences?: Json | null
          readable_quest_cards_enabled?: boolean | null
          referral_code?: string | null
          referral_count?: number | null
          referred_by?: string | null
          referred_by_code?: string | null
          rising_sign?: string | null
          selected_mentor_id?: string | null
          stat_mode?: string
          stats_enabled?: boolean
          streak_at_risk?: boolean | null
          streak_at_risk_since?: string | null
          streak_freezes_available?: number | null
          streak_freezes_reset_at?: string | null
          quest_suggestion_names?: boolean
          quest_suggestion_limit?: number
          task_reminders_enabled?: boolean | null
          timezone?: string | null
          total_quests_completed?: number | null
          updated_at?: string | null
          venus_sign?: string | null
          zodiac_sign?: string | null
        }
        Update: {
          astral_encounters_enabled?: boolean | null
          birth_location?: string | null
          birth_time?: string | null
          birthdate?: string | null
          completed_tasks_stay_in_place?: boolean | null
          cosmic_profile_generated_at?: string | null
          created_at?: string | null
          current_habit_streak?: number | null
          daily_push_enabled?: boolean | null
          daily_push_time?: string | null
          daily_push_window?: string | null
          daily_quote_push_enabled?: boolean | null
          daily_quote_push_time?: string | null
          daily_quote_push_window?: string | null
          email?: string | null
          faction?: string | null
          checkin_reminders_enabled?: boolean
          habit_reminders_enabled?: boolean | null
          id?: string
          last_encounter_quest_count?: number | null
          last_streak_freeze_used?: string | null
          last_weekly_encounter?: string | null
          life_status?: string
          life_status_expires_at?: string | null
          life_status_set_at?: string | null
          longest_habit_streak?: number | null
          mars_sign?: string | null
          mercury_sign?: string | null
          moon_sign?: string | null
          next_encounter_quest_count?: number | null
          onboarding_completed?: boolean | null
          onboarding_data?: Json | null
          onboarding_step?: string | null
          paypal_email?: string | null
          preferences?: Json | null
          readable_quest_cards_enabled?: boolean | null
          referral_code?: string | null
          referral_count?: number | null
          referred_by?: string | null
          referred_by_code?: string | null
          rising_sign?: string | null
          selected_mentor_id?: string | null
          stat_mode?: string
          stats_enabled?: boolean
          streak_at_risk?: boolean | null
          streak_at_risk_since?: string | null
          streak_freezes_available?: number | null
          streak_freezes_reset_at?: string | null
          quest_suggestion_names?: boolean
          quest_suggestion_limit?: number
          task_reminders_enabled?: boolean | null
          timezone?: string | null
          total_quests_completed?: number | null
          updated_at?: string | null
          venus_sign?: string | null
          zodiac_sign?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_selected_mentor_id_fkey"
            columns: ["selected_mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      prompt_templates: {
        Row: {
          category: string
          created_at: string | null
          id: string
          is_active: boolean | null
          output_constraints: Json | null
          system_prompt: string
          template_key: string
          template_name: string
          updated_at: string | null
          user_prompt_template: string
          validation_rules: Json | null
          variables: Json | null
        }
        Insert: {
          category: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          output_constraints?: Json | null
          system_prompt: string
          template_key: string
          template_name: string
          updated_at?: string | null
          user_prompt_template: string
          validation_rules?: Json | null
          variables?: Json | null
        }
        Update: {
          category?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          output_constraints?: Json | null
          system_prompt?: string
          template_key?: string
          template_name?: string
          updated_at?: string | null
          user_prompt_template?: string
          validation_rules?: Json | null
          variables?: Json | null
        }
        Relationships: []
      }
      push_device_tokens: {
        Row: {
          created_at: string | null
          device_token: string
          id: string
          installation_id: string | null
          platform: string
          updated_at: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_token: string
          id?: string
          installation_id?: string | null
          platform: string
          updated_at?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_token?: string
          id?: string
          installation_id?: string | null
          platform?: string
          updated_at?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_notification_queue: {
        Row: {
          attempt_count: number
          body: string
          channel: string
          claimed_at: string | null
          claimed_by: string | null
          context: Json | null
          created_at: string | null
          dedupe_key: string
          delivered: boolean | null
          delivered_at: string | null
          id: string
          last_error: string | null
          next_retry_at: string | null
          notification_type: string
          opened_at: string | null
          payload: Json
          priority: number
          read_at: string | null
          scheduled_for: string
          source_id: string
          source_table: string
          status: string
          title: string
          user_id: string
        }
        Insert: {
          attempt_count?: number
          body: string
          channel?: string
          claimed_at?: string | null
          claimed_by?: string | null
          context?: Json | null
          created_at?: string | null
          dedupe_key: string
          delivered?: boolean | null
          delivered_at?: string | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          notification_type: string
          opened_at?: string | null
          payload?: Json
          priority: number
          read_at?: string | null
          scheduled_for: string
          source_id: string
          source_table: string
          status?: string
          title: string
          user_id: string
        }
        Update: {
          attempt_count?: number
          body?: string
          channel?: string
          claimed_at?: string | null
          claimed_by?: string | null
          context?: Json | null
          created_at?: string | null
          dedupe_key?: string
          delivered?: boolean | null
          delivered_at?: string | null
          id?: string
          last_error?: string | null
          next_retry_at?: string | null
          notification_type?: string
          opened_at?: string | null
          payload?: Json
          priority?: number
          read_at?: string | null
          scheduled_for?: string
          source_id?: string
          source_table?: string
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_notification_queue_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string
          updated_at: string | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      questionnaire_responses: {
        Row: {
          answer_tags: string[]
          created_at: string | null
          id: string
          question_id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          answer_tags: string[]
          created_at?: string | null
          id?: string
          question_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          answer_tags?: string[]
          created_at?: string | null
          id?: string
          question_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionnaire_responses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          author: string | null
          category: string | null
          created_at: string | null
          emotional_triggers: string[] | null
          id: string
          intensity: string | null
          is_premium: boolean | null
          mentor_id: string | null
          tags: string[] | null
          text: string
        }
        Insert: {
          author?: string | null
          category?: string | null
          created_at?: string | null
          emotional_triggers?: string[] | null
          id?: string
          intensity?: string | null
          is_premium?: boolean | null
          mentor_id?: string | null
          tags?: string[] | null
          text: string
        }
        Update: {
          author?: string | null
          category?: string | null
          created_at?: string | null
          emotional_triggers?: string[] | null
          id?: string
          intensity?: string | null
          is_premium?: boolean | null
          mentor_id?: string | null
          tags?: string[] | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotes_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_codes: {
        Row: {
          affiliate_provider: string | null
          apple_offer_campaign_identifier: string | null
          apple_offer_code_expires_at: string | null
          apple_offer_code_id: string | null
          apple_offer_code_last_error: string | null
          apple_offer_code_status: string | null
          apple_offer_code_synced_at: string | null
          code: string
          created_at: string | null
          id: string
          influencer_email: string | null
          influencer_handle: string | null
          influencer_name: string | null
          is_active: boolean | null
          owner_type: string
          owner_user_id: string | null
          payout_identifier: string | null
          payout_method: string | null
          tier: string | null
          total_conversions: number | null
          total_revenue: number | null
          total_signups: number | null
        }
        Insert: {
          affiliate_provider?: string | null
          apple_offer_campaign_identifier?: string | null
          apple_offer_code_expires_at?: string | null
          apple_offer_code_id?: string | null
          apple_offer_code_last_error?: string | null
          apple_offer_code_status?: string | null
          apple_offer_code_synced_at?: string | null
          code: string
          created_at?: string | null
          id?: string
          influencer_email?: string | null
          influencer_handle?: string | null
          influencer_name?: string | null
          is_active?: boolean | null
          owner_type: string
          owner_user_id?: string | null
          payout_identifier?: string | null
          payout_method?: string | null
          tier?: string | null
          total_conversions?: number | null
          total_revenue?: number | null
          total_signups?: number | null
        }
        Update: {
          affiliate_provider?: string | null
          apple_offer_campaign_identifier?: string | null
          apple_offer_code_expires_at?: string | null
          apple_offer_code_id?: string | null
          apple_offer_code_last_error?: string | null
          apple_offer_code_status?: string | null
          apple_offer_code_synced_at?: string | null
          code?: string
          created_at?: string | null
          id?: string
          influencer_email?: string | null
          influencer_handle?: string | null
          influencer_name?: string | null
          is_active?: boolean | null
          owner_type?: string
          owner_user_id?: string | null
          payout_identifier?: string | null
          payout_method?: string | null
          tier?: string | null
          total_conversions?: number | null
          total_revenue?: number | null
          total_signups?: number | null
        }
        Relationships: []
      }
      referral_config: {
        Row: {
          config_key: string
          config_value: Json
          created_at: string
          description: string | null
          id: string
          updated_at: string
        }
        Insert: {
          config_key: string
          config_value: Json
          created_at?: string
          description?: string | null
          id?: string
          updated_at?: string
        }
        Update: {
          config_key?: string
          config_value?: Json
          created_at?: string
          description?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      referral_payouts: {
        Row: {
          admin_notes: string | null
          amount: number
          apple_transaction_id: string | null
          approved_at: string | null
          created_at: string | null
          failure_reason: string | null
          id: string
          last_retry_at: string | null
          next_retry_at: string | null
          paid_at: string | null
          payout_type: string
          paypal_payer_id: string | null
          paypal_transaction_id: string | null
          referee_id: string
          referral_code_id: string | null
          referrer_id: string | null
          rejected_at: string | null
          retry_count: number | null
          status: string
          subscription_id: string | null
        }
        Insert: {
          admin_notes?: string | null
          amount: number
          apple_transaction_id?: string | null
          approved_at?: string | null
          created_at?: string | null
          failure_reason?: string | null
          id?: string
          last_retry_at?: string | null
          next_retry_at?: string | null
          paid_at?: string | null
          payout_type: string
          paypal_payer_id?: string | null
          paypal_transaction_id?: string | null
          referee_id: string
          referral_code_id?: string | null
          referrer_id?: string | null
          rejected_at?: string | null
          retry_count?: number | null
          status?: string
          subscription_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          apple_transaction_id?: string | null
          approved_at?: string | null
          created_at?: string | null
          failure_reason?: string | null
          id?: string
          last_retry_at?: string | null
          next_retry_at?: string | null
          paid_at?: string | null
          payout_type?: string
          paypal_payer_id?: string | null
          paypal_transaction_id?: string | null
          referee_id?: string
          referral_code_id?: string | null
          referrer_id?: string | null
          rejected_at?: string | null
          retry_count?: number | null
          status?: string
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referral_payouts_referee_id_fkey"
            columns: ["referee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_payouts_referral_code_id_fkey"
            columns: ["referral_code_id"]
            isOneToOne: false
            referencedRelation: "referral_codes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_payouts_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reminders: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          label: string | null
          time_of_day: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          label?: string | null
          time_of_day: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          label?: string | null
          time_of_day?: string
          user_id?: string
        }
        Relationships: []
      }
      resist_log: {
        Row: {
          care_boost: number | null
          created_at: string | null
          encounter_id: string | null
          habit_id: string
          id: string
          result: string
          user_id: string
          xp_earned: number | null
        }
        Insert: {
          care_boost?: number | null
          created_at?: string | null
          encounter_id?: string | null
          habit_id: string
          id?: string
          result: string
          user_id: string
          xp_earned?: number | null
        }
        Update: {
          care_boost?: number | null
          created_at?: string | null
          encounter_id?: string | null
          habit_id?: string
          id?: string
          result?: string
          user_id?: string
          xp_earned?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "resist_log_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "astral_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resist_log_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "user_bad_habits"
            referencedColumns: ["id"]
          },
        ]
      }
      rhythm_track_ratings: {
        Row: {
          created_at: string | null
          id: string
          rating: string
          track_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          rating: string
          track_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          rating?: string
          track_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rhythm_track_ratings_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "rhythm_tracks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rhythm_track_ratings_track_id_fkey"
            columns: ["track_id"]
            isOneToOne: false
            referencedRelation: "rhythm_tracks_with_scores"
            referencedColumns: ["id"]
          },
        ]
      }
      rhythm_tracks: {
        Row: {
          audio_url: string
          bpm: number
          created_at: string | null
          difficulty_tier: string | null
          duration_seconds: number
          genre: string | null
          id: string
          is_active: boolean | null
          play_count: number | null
          prompt: string
          storage_path: string
        }
        Insert: {
          audio_url: string
          bpm: number
          created_at?: string | null
          difficulty_tier?: string | null
          duration_seconds: number
          genre?: string | null
          id?: string
          is_active?: boolean | null
          play_count?: number | null
          prompt: string
          storage_path: string
        }
        Update: {
          audio_url?: string
          bpm?: number
          created_at?: string | null
          difficulty_tier?: string | null
          duration_seconds?: number
          genre?: string | null
          id?: string
          is_active?: boolean | null
          play_count?: number | null
          prompt?: string
          storage_path?: string
        }
        Relationships: []
      }
      security_audit_log: {
        Row: {
          created_at: string
          details: Json | null
          event_type: string
          function_name: string
          id: string
          ip_address: string | null
          user_agent: string | null
        }
        Insert: {
          created_at?: string
          details?: Json | null
          event_type: string
          function_name: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          details?: Json | null
          event_type?: string
          function_name?: string
          id?: string
          ip_address?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      shout_push_log: {
        Row: {
          community_id: string | null
          epic_id: string | null
          id: string
          recipient_id: string
          sender_id: string
          sent_at: string
        }
        Insert: {
          community_id?: string | null
          epic_id?: string | null
          id?: string
          recipient_id: string
          sender_id: string
          sent_at?: string
        }
        Update: {
          community_id?: string | null
          epic_id?: string | null
          id?: string
          recipient_id?: string
          sender_id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shout_push_log_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shout_push_log_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shout_push_log_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shout_push_log_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_characters: {
        Row: {
          arc_stage: string | null
          archetype: string
          backstory: string | null
          catchphrase: string | null
          core_motivation: string | null
          created_at: string | null
          current_goal: string | null
          fate: string | null
          first_appeared_chapter: number | null
          first_appeared_epic_id: string | null
          greatest_fear: string | null
          id: string
          is_active: boolean | null
          last_seen_chapter: number | null
          last_seen_epic_id: string | null
          name: string
          relationship_history: string[] | null
          relationship_to_user: string | null
          secret_shame: string | null
          signature_feature: string | null
          species: string | null
          speech_pattern: string | null
          times_encountered: number | null
          updated_at: string | null
          user_id: string
          visual_description: string | null
        }
        Insert: {
          arc_stage?: string | null
          archetype: string
          backstory?: string | null
          catchphrase?: string | null
          core_motivation?: string | null
          created_at?: string | null
          current_goal?: string | null
          fate?: string | null
          first_appeared_chapter?: number | null
          first_appeared_epic_id?: string | null
          greatest_fear?: string | null
          id?: string
          is_active?: boolean | null
          last_seen_chapter?: number | null
          last_seen_epic_id?: string | null
          name: string
          relationship_history?: string[] | null
          relationship_to_user?: string | null
          secret_shame?: string | null
          signature_feature?: string | null
          species?: string | null
          speech_pattern?: string | null
          times_encountered?: number | null
          updated_at?: string | null
          user_id: string
          visual_description?: string | null
        }
        Update: {
          arc_stage?: string | null
          archetype?: string
          backstory?: string | null
          catchphrase?: string | null
          core_motivation?: string | null
          created_at?: string | null
          current_goal?: string | null
          fate?: string | null
          first_appeared_chapter?: number | null
          first_appeared_epic_id?: string | null
          greatest_fear?: string | null
          id?: string
          is_active?: boolean | null
          last_seen_chapter?: number | null
          last_seen_epic_id?: string | null
          name?: string
          relationship_history?: string[] | null
          relationship_to_user?: string | null
          secret_shame?: string | null
          signature_feature?: string | null
          species?: string | null
          speech_pattern?: string | null
          times_encountered?: number | null
          updated_at?: string | null
          user_id?: string
          visual_description?: string | null
        }
        Relationships: []
      }
      story_universe: {
        Row: {
          active_mysteries: string[] | null
          created_at: string | null
          foreshadowing_seeds: string[] | null
          id: string
          memorable_moments: string[] | null
          prophecy_fragments: string[] | null
          resolved_mysteries: string[] | null
          running_callbacks: string[] | null
          updated_at: string | null
          user_id: string
          world_era: string | null
          world_name: string | null
        }
        Insert: {
          active_mysteries?: string[] | null
          created_at?: string | null
          foreshadowing_seeds?: string[] | null
          id?: string
          memorable_moments?: string[] | null
          prophecy_fragments?: string[] | null
          resolved_mysteries?: string[] | null
          running_callbacks?: string[] | null
          updated_at?: string | null
          user_id: string
          world_era?: string | null
          world_name?: string | null
        }
        Update: {
          active_mysteries?: string[] | null
          created_at?: string | null
          foreshadowing_seeds?: string[] | null
          id?: string
          memorable_moments?: string[] | null
          prophecy_fragments?: string[] | null
          resolved_mysteries?: string[] | null
          running_callbacks?: string[] | null
          updated_at?: string | null
          user_id?: string
          world_era?: string | null
          world_name?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at: string | null
          cancelled_at: string | null
          created_at: string | null
          current_period_end: string
          current_period_start: string
          environment: string | null
          id: string
          plan: string
          source: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string | null
          trial_ends_at: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          cancel_at?: string | null
          cancelled_at?: string | null
          created_at?: string | null
          current_period_end: string
          current_period_start: string
          environment?: string | null
          id?: string
          plan: string
          source?: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at?: string | null
          cancelled_at?: string | null
          created_at?: string | null
          current_period_end?: string
          current_period_start?: string
          environment?: string | null
          id?: string
          plan?: string
          source?: string | null
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string | null
          trial_ends_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      subtasks: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          created_at: string
          id: string
          sort_order: number | null
          task_id: string
          title: string
          user_id: string
        }
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string
          id?: string
          sort_order?: number | null
          task_id: string
          title: string
          user_id: string
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          created_at?: string
          id?: string
          sort_order?: number | null
          task_id?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_contexts: {
        Row: {
          color: string | null
          created_at: string
          icon: string | null
          id: string
          is_default: boolean | null
          name: string
          user_id: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_default?: boolean | null
          name: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_default?: boolean | null
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      task_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_size_bytes: number
          file_url: string
          id: string
          is_image: boolean
          mime_type: string
          sort_order: number
          task_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_size_bytes?: number
          file_url: string
          id?: string
          is_image?: boolean
          mime_type: string
          sort_order?: number
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_size_bytes?: number
          file_url?: string
          id?: string
          is_image?: boolean
          mime_type?: string
          sort_order?: number
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          created_at: string
          depends_on_task_id: string
          id: string
          task_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          depends_on_task_id: string
          id?: string
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          depends_on_task_id?: string
          id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_depends_on_task_id_fkey"
            columns: ["depends_on_task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_dependencies_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_reminders_log: {
        Row: {
          created_at: string | null
          id: string
          notification_status: string | null
          reminder_sent_at: string
          task_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          notification_status?: string | null
          reminder_sent_at?: string
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          notification_status?: string | null
          reminder_sent_at?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_reminders_log_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      user_ai_learning: {
        Row: {
          acceptance_rate: number | null
          common_contexts: string[] | null
          conversation_profile: Json | null
          created_at: string
          day_of_week_patterns: Json | null
          energy_by_hour: Json | null
          engagement_hours: number[] | null
          failed_patterns: Json | null
          id: string
          inferred_work_style: string | null
          interaction_count: number | null
          last_companion_chat_at: string | null
          last_interaction_at: string | null
          modification_rate: number | null
          overwhelm_signals: number | null
          peak_productivity_times: string[] | null
          preference_weights: Json | null
          preferred_epic_duration: number | null
          preferred_habit_difficulty: string | null
          preferred_habit_frequency: string | null
          scheduling_patterns: Json | null
          successful_patterns: Json | null
          task_completion_times: Json | null
          updated_at: string
          user_id: string
          work_style_confidence: number | null
          work_style_signals: Json | null
        }
        Insert: {
          acceptance_rate?: number | null
          common_contexts?: string[] | null
          conversation_profile?: Json | null
          created_at?: string
          day_of_week_patterns?: Json | null
          energy_by_hour?: Json | null
          engagement_hours?: number[] | null
          failed_patterns?: Json | null
          id?: string
          inferred_work_style?: string | null
          interaction_count?: number | null
          last_companion_chat_at?: string | null
          last_interaction_at?: string | null
          modification_rate?: number | null
          overwhelm_signals?: number | null
          peak_productivity_times?: string[] | null
          preference_weights?: Json | null
          preferred_epic_duration?: number | null
          preferred_habit_difficulty?: string | null
          preferred_habit_frequency?: string | null
          scheduling_patterns?: Json | null
          successful_patterns?: Json | null
          task_completion_times?: Json | null
          updated_at?: string
          user_id: string
          work_style_confidence?: number | null
          work_style_signals?: Json | null
        }
        Update: {
          acceptance_rate?: number | null
          common_contexts?: string[] | null
          conversation_profile?: Json | null
          created_at?: string
          day_of_week_patterns?: Json | null
          energy_by_hour?: Json | null
          engagement_hours?: number[] | null
          failed_patterns?: Json | null
          id?: string
          inferred_work_style?: string | null
          interaction_count?: number | null
          last_companion_chat_at?: string | null
          last_interaction_at?: string | null
          modification_rate?: number | null
          overwhelm_signals?: number | null
          peak_productivity_times?: string[] | null
          preference_weights?: Json | null
          preferred_epic_duration?: number | null
          preferred_habit_difficulty?: string | null
          preferred_habit_frequency?: string | null
          scheduling_patterns?: Json | null
          successful_patterns?: Json | null
          task_completion_times?: Json | null
          updated_at?: string
          user_id?: string
          work_style_confidence?: number | null
          work_style_signals?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "user_ai_learning_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_ai_preferences: {
        Row: {
          avg_message_length: number | null
          avoid_topics: string[] | null
          companion_mode: string
          companion_mode_adaptation_enabled: boolean
          created_at: string | null
          detail_level: string | null
          engagement_patterns: Json | null
          formality: string | null
          id: string
          learning_updated_at: string | null
          message_count: number | null
          preferred_length: string | null
          prefers_direct_answers: boolean | null
          prefers_formal_language: boolean | null
          response_style: string | null
          tone_preference: string | null
          updated_at: string | null
          user_id: string
          uses_emojis: boolean | null
        }
        Insert: {
          avg_message_length?: number | null
          avoid_topics?: string[] | null
          companion_mode?: string
          companion_mode_adaptation_enabled?: boolean
          created_at?: string | null
          detail_level?: string | null
          engagement_patterns?: Json | null
          formality?: string | null
          id?: string
          learning_updated_at?: string | null
          message_count?: number | null
          preferred_length?: string | null
          prefers_direct_answers?: boolean | null
          prefers_formal_language?: boolean | null
          response_style?: string | null
          tone_preference?: string | null
          updated_at?: string | null
          user_id: string
          uses_emojis?: boolean | null
        }
        Update: {
          avg_message_length?: number | null
          avoid_topics?: string[] | null
          companion_mode?: string
          companion_mode_adaptation_enabled?: boolean
          created_at?: string | null
          detail_level?: string | null
          engagement_patterns?: Json | null
          formality?: string | null
          id?: string
          learning_updated_at?: string | null
          message_count?: number | null
          preferred_length?: string | null
          prefers_direct_answers?: boolean | null
          prefers_formal_language?: boolean | null
          response_style?: string | null
          tone_preference?: string | null
          updated_at?: string | null
          user_id?: string
          uses_emojis?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "user_ai_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_bad_habits: {
        Row: {
          created_at: string | null
          current_streak: number | null
          habit_theme: string
          icon: string | null
          id: string
          is_active: boolean | null
          last_resisted_at: string | null
          longest_streak: number | null
          name: string
          times_resisted: number | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          current_streak?: number | null
          habit_theme: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          last_resisted_at?: string | null
          longest_streak?: number | null
          name: string
          times_resisted?: number | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          current_streak?: number | null
          habit_theme?: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          last_resisted_at?: string | null
          longest_streak?: number | null
          name?: string
          times_resisted?: number | null
          user_id?: string
        }
        Relationships: []
      }
      user_calendar_connections: {
        Row: {
          access_token: string | null
          calendar_email: string | null
          calendar_id: string | null
          created_at: string | null
          id: string
          last_synced_at: string | null
          platform: string
          primary_calendar_id: string | null
          primary_calendar_name: string | null
          provider: string
          refresh_token: string | null
          sync_enabled: boolean | null
          sync_mode: string
          sync_token: string | null
          token_expires_at: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          access_token?: string | null
          calendar_email?: string | null
          calendar_id?: string | null
          created_at?: string | null
          id?: string
          last_synced_at?: string | null
          platform?: string
          primary_calendar_id?: string | null
          primary_calendar_name?: string | null
          provider: string
          refresh_token?: string | null
          sync_enabled?: boolean | null
          sync_mode?: string
          sync_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          access_token?: string | null
          calendar_email?: string | null
          calendar_id?: string | null
          created_at?: string | null
          id?: string
          last_synced_at?: string | null
          platform?: string
          primary_calendar_id?: string | null
          primary_calendar_name?: string | null
          provider?: string
          refresh_token?: string | null
          sync_enabled?: boolean | null
          sync_mode?: string
          sync_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      quest_calendar_links: {
        Row: {
          connection_id: string
          created_at: string
          external_calendar_id: string | null
          external_event_id: string
          id: string
          last_app_sync_at: string | null
          last_conflict_at: string | null
          last_provider_sync_at: string | null
          provider: string
          sync_mode: string
          task_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          connection_id: string
          created_at?: string
          external_calendar_id?: string | null
          external_event_id: string
          id?: string
          last_app_sync_at?: string | null
          last_conflict_at?: string | null
          last_provider_sync_at?: string | null
          provider: string
          sync_mode?: string
          task_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          external_calendar_id?: string | null
          external_event_id?: string
          id?: string
          last_app_sync_at?: string | null
          last_conflict_at?: string | null
          last_provider_sync_at?: string | null
          provider?: string
          sync_mode?: string
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quest_calendar_links_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "user_calendar_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quest_calendar_links_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      user_challenges: {
        Row: {
          challenge_id: string | null
          created_at: string | null
          current_day: number | null
          end_date: string
          id: string
          start_date: string
          status: string | null
          user_id: string
        }
        Insert: {
          challenge_id?: string | null
          created_at?: string | null
          current_day?: number | null
          end_date: string
          id?: string
          start_date?: string
          status?: string | null
          user_id: string
        }
        Update: {
          challenge_id?: string | null
          created_at?: string | null
          current_day?: number | null
          end_date?: string
          id?: string
          start_date?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_challenges_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "challenges"
            referencedColumns: ["id"]
          },
        ]
      }
      quest_outlook_task_links: {
        Row: {
          connection_id: string
          created_at: string
          external_task_id: string
          external_task_list_id: string
          id: string
          last_app_sync_at: string | null
          last_provider_sync_at: string | null
          provider: string
          sync_mode: string
          task_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          connection_id: string
          created_at?: string
          external_task_id: string
          external_task_list_id: string
          id?: string
          last_app_sync_at?: string | null
          last_provider_sync_at?: string | null
          provider?: string
          sync_mode?: string
          task_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          external_task_id?: string
          external_task_list_id?: string
          id?: string
          last_app_sync_at?: string | null
          last_provider_sync_at?: string | null
          provider?: string
          sync_mode?: string
          task_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quest_outlook_task_links_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "user_calendar_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quest_outlook_task_links_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "daily_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      user_companion: {
        Row: {
          alignment: number | null
          body: number | null
          bond_level: number | null
          bond_portrait_urls: Json | null
          cached_creature_name: string | null
          companion_name: string | null
          care_balance: number | null
          care_consistency: number | null
          care_intent: number | null
          care_pattern: Json | null
          care_recovery: number | null
          care_responsiveness: number | null
          care_score: number | null
          completion_timestamps: Json | null
          connection: number | null
          core_element: string
          created_at: string
          creativity: number | null
          current_image_focal_x: number | null
          current_image_focal_y: number | null
          current_image_url: string | null
          current_mood: string | null
          current_stage: number
          current_xp: number
          death_cause: string | null
          death_date: string | null
          discipline: number | null
          dormancy_count: number | null
          dormancy_recovery_days: number | null
          dormant_image_focal_x: number | null
          dormant_image_focal_y: number | null
          dormant_image_url: string | null
          dormant_since: string | null
          evolution_path: string | null
          evolution_path_locked: boolean | null
          eye_color: string | null
          favorite_color: string
          fur_color: string | null
          happiness: number | null
          hunger: number | null
          id: string
          image_lineage_metadata: Json | null
          image_regenerations_used: number
          inactive_days: number | null
          initial_image_focal_x: number | null
          initial_image_focal_y: number | null
          initial_image_url: string | null
          is_alive: boolean | null
          last_7_days_activity: Json | null
          last_activity_date: string | null
          last_energy_update: string | null
          last_interaction_at: string | null
          last_maintenance_at: string | null
          last_maintenance_summary: string | null
          last_mood_update: string | null
          last_weekly_maintenance_date: string | null
          launcher_image_focal_x: number | null
          launcher_image_focal_y: number | null
          launcher_image_source_url: string | null
          launcher_image_url: string | null
          legacy_traits: Json | null
          mind: number | null
          neglected_image_focal_x: number | null
          neglected_image_focal_y: number | null
          neglected_image_url: string | null
          path_determination_date: string | null
          power: number | null
          preset_id: string | null
          recovery_progress: number | null
          resolve: number | null
          scar_history: Json | null
          scarred_image_url: string | null
          scars: Json | null
          soul: number | null
          spirit_animal: string
          story_tone: string
          total_interactions: number | null
          updated_at: string
          user_id: string
          vitality: number | null
          visual_identity_profile: Json | null
          wisdom: number | null
        }
        Insert: {
          alignment?: number | null
          body?: number | null
          bond_level?: number | null
          bond_portrait_urls?: Json | null
          cached_creature_name?: string | null
          companion_name?: string | null
          care_balance?: number | null
          care_consistency?: number | null
          care_intent?: number | null
          care_pattern?: Json | null
          care_recovery?: number | null
          care_responsiveness?: number | null
          care_score?: number | null
          completion_timestamps?: Json | null
          connection?: number | null
          core_element: string
          created_at?: string
          creativity?: number | null
          current_image_focal_x?: number | null
          current_image_focal_y?: number | null
          current_image_url?: string | null
          current_mood?: string | null
          current_stage?: number
          current_xp?: number
          death_cause?: string | null
          death_date?: string | null
          discipline?: number | null
          dormancy_count?: number | null
          dormancy_recovery_days?: number | null
          dormant_image_focal_x?: number | null
          dormant_image_focal_y?: number | null
          dormant_image_url?: string | null
          dormant_since?: string | null
          evolution_path?: string | null
          evolution_path_locked?: boolean | null
          eye_color?: string | null
          favorite_color: string
          fur_color?: string | null
          happiness?: number | null
          hunger?: number | null
          id?: string
          image_lineage_metadata?: Json | null
          image_regenerations_used?: number
          inactive_days?: number | null
          initial_image_focal_x?: number | null
          initial_image_focal_y?: number | null
          initial_image_url?: string | null
          is_alive?: boolean | null
          last_7_days_activity?: Json | null
          last_activity_date?: string | null
          last_energy_update?: string | null
          last_interaction_at?: string | null
          last_maintenance_at?: string | null
          last_maintenance_summary?: string | null
          last_mood_update?: string | null
          last_weekly_maintenance_date?: string | null
          launcher_image_focal_x?: number | null
          launcher_image_focal_y?: number | null
          launcher_image_source_url?: string | null
          launcher_image_url?: string | null
          legacy_traits?: Json | null
          mind?: number | null
          neglected_image_focal_x?: number | null
          neglected_image_focal_y?: number | null
          neglected_image_url?: string | null
          path_determination_date?: string | null
          power?: number | null
          preset_id?: string | null
          recovery_progress?: number | null
          resolve?: number | null
          scar_history?: Json | null
          scarred_image_url?: string | null
          scars?: Json | null
          soul?: number | null
          spirit_animal: string
          story_tone?: string
          total_interactions?: number | null
          updated_at?: string
          user_id: string
          vitality?: number | null
          visual_identity_profile?: Json | null
          wisdom?: number | null
        }
        Update: {
          alignment?: number | null
          body?: number | null
          bond_level?: number | null
          bond_portrait_urls?: Json | null
          cached_creature_name?: string | null
          companion_name?: string | null
          care_balance?: number | null
          care_consistency?: number | null
          care_intent?: number | null
          care_pattern?: Json | null
          care_recovery?: number | null
          care_responsiveness?: number | null
          care_score?: number | null
          completion_timestamps?: Json | null
          connection?: number | null
          core_element?: string
          created_at?: string
          creativity?: number | null
          current_image_focal_x?: number | null
          current_image_focal_y?: number | null
          current_image_url?: string | null
          current_mood?: string | null
          current_stage?: number
          current_xp?: number
          death_cause?: string | null
          death_date?: string | null
          discipline?: number | null
          dormancy_count?: number | null
          dormancy_recovery_days?: number | null
          dormant_image_focal_x?: number | null
          dormant_image_focal_y?: number | null
          dormant_image_url?: string | null
          dormant_since?: string | null
          evolution_path?: string | null
          evolution_path_locked?: boolean | null
          eye_color?: string | null
          favorite_color?: string
          fur_color?: string | null
          happiness?: number | null
          hunger?: number | null
          id?: string
          image_lineage_metadata?: Json | null
          image_regenerations_used?: number
          inactive_days?: number | null
          initial_image_focal_x?: number | null
          initial_image_focal_y?: number | null
          initial_image_url?: string | null
          is_alive?: boolean | null
          last_7_days_activity?: Json | null
          last_activity_date?: string | null
          last_energy_update?: string | null
          last_interaction_at?: string | null
          last_maintenance_at?: string | null
          last_maintenance_summary?: string | null
          last_mood_update?: string | null
          last_weekly_maintenance_date?: string | null
          launcher_image_focal_x?: number | null
          launcher_image_focal_y?: number | null
          launcher_image_source_url?: string | null
          launcher_image_url?: string | null
          legacy_traits?: Json | null
          mind?: number | null
          neglected_image_focal_x?: number | null
          neglected_image_focal_y?: number | null
          neglected_image_url?: string | null
          path_determination_date?: string | null
          power?: number | null
          preset_id?: string | null
          recovery_progress?: number | null
          resolve?: number | null
          scar_history?: Json | null
          scarred_image_url?: string | null
          scars?: Json | null
          soul?: number | null
          spirit_animal?: string
          story_tone?: string
          total_interactions?: number | null
          updated_at?: string
          user_id?: string
          vitality?: number | null
          visual_identity_profile?: Json | null
          wisdom?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_companion_preset_id_fkey"
            columns: ["preset_id"]
            isOneToOne: false
            referencedRelation: "companion_presets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_companion_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_companion_skins: {
        Row: {
          acquired_at: string | null
          acquired_via: string | null
          id: string
          is_equipped: boolean | null
          skin_id: string
          user_id: string
        }
        Insert: {
          acquired_at?: string | null
          acquired_via?: string | null
          id?: string
          is_equipped?: boolean | null
          skin_id: string
          user_id: string
        }
        Update: {
          acquired_at?: string | null
          acquired_via?: string | null
          id?: string
          is_equipped?: boolean | null
          skin_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_companion_skins_skin_id_fkey"
            columns: ["skin_id"]
            isOneToOne: false
            referencedRelation: "companion_skins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_companion_skins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_cosmic_deep_dives: {
        Row: {
          action_insight: string | null
          challenges: string[]
          chart_synergy: string | null
          comfort_needs: string | null
          compatible_signs: string[]
          core_identity: string | null
          created_at: string
          daily_practice: string
          emotional_insight: string | null
          emotional_landscape: string | null
          emotional_triggers: string[] | null
          first_impressions: string | null
          for_date: string
          growth_areas: string[] | null
          id: string
          identity_insight: string | null
          in_relationships: string
          in_wellness: string
          in_work: string
          intuitive_gifts: string | null
          life_purpose: string | null
          love_insight: string | null
          mental_insight: string | null
          natural_strengths: string[] | null
          overview: string
          placement: string
          presentation_tips: string[] | null
          sign: string
          social_insight: string | null
          social_superpowers: string | null
          strengths: string[]
          tagline: string
          title: string
          todays_focus: string | null
          user_id: string
          your_aura: string | null
        }
        Insert: {
          action_insight?: string | null
          challenges?: string[]
          chart_synergy?: string | null
          comfort_needs?: string | null
          compatible_signs?: string[]
          core_identity?: string | null
          created_at?: string
          daily_practice: string
          emotional_insight?: string | null
          emotional_landscape?: string | null
          emotional_triggers?: string[] | null
          first_impressions?: string | null
          for_date: string
          growth_areas?: string[] | null
          id?: string
          identity_insight?: string | null
          in_relationships: string
          in_wellness: string
          in_work: string
          intuitive_gifts?: string | null
          life_purpose?: string | null
          love_insight?: string | null
          mental_insight?: string | null
          natural_strengths?: string[] | null
          overview: string
          placement: string
          presentation_tips?: string[] | null
          sign: string
          social_insight?: string | null
          social_superpowers?: string | null
          strengths?: string[]
          tagline: string
          title: string
          todays_focus?: string | null
          user_id: string
          your_aura?: string | null
        }
        Update: {
          action_insight?: string | null
          challenges?: string[]
          chart_synergy?: string | null
          comfort_needs?: string | null
          compatible_signs?: string[]
          core_identity?: string | null
          created_at?: string
          daily_practice?: string
          emotional_insight?: string | null
          emotional_landscape?: string | null
          emotional_triggers?: string[] | null
          first_impressions?: string | null
          for_date?: string
          growth_areas?: string[] | null
          id?: string
          identity_insight?: string | null
          in_relationships?: string
          in_wellness?: string
          in_work?: string
          intuitive_gifts?: string | null
          life_purpose?: string | null
          love_insight?: string | null
          mental_insight?: string | null
          natural_strengths?: string[] | null
          overview?: string
          placement?: string
          presentation_tips?: string[] | null
          sign?: string
          social_insight?: string | null
          social_superpowers?: string | null
          strengths?: string[]
          tagline?: string
          title?: string
          todays_focus?: string | null
          user_id?: string
          your_aura?: string | null
        }
        Relationships: []
      }
      user_daily_horoscopes: {
        Row: {
          cosmic_tip: string | null
          created_at: string | null
          energy_forecast: Json | null
          for_date: string
          horoscope_text: string
          id: string
          is_personalized: boolean
          placement_insights: Json | null
          user_id: string
          zodiac: string
        }
        Insert: {
          cosmic_tip?: string | null
          created_at?: string | null
          energy_forecast?: Json | null
          for_date?: string
          horoscope_text: string
          id?: string
          is_personalized?: boolean
          placement_insights?: Json | null
          user_id: string
          zodiac: string
        }
        Update: {
          cosmic_tip?: string | null
          created_at?: string | null
          energy_forecast?: Json | null
          for_date?: string
          horoscope_text?: string
          id?: string
          is_personalized?: boolean
          placement_insights?: Json | null
          user_id?: string
          zodiac?: string
        }
        Relationships: []
      }
      user_daily_pushes: {
        Row: {
          created_at: string
          daily_pep_talk_id: string
          delivered_at: string | null
          id: string
          scheduled_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          daily_pep_talk_id: string
          delivered_at?: string | null
          id?: string
          scheduled_at: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_pep_talk_id?: string
          delivered_at?: string | null
          id?: string
          scheduled_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_daily_pushes_daily_pep_talk_id_fkey"
            columns: ["daily_pep_talk_id"]
            isOneToOne: false
            referencedRelation: "daily_pep_talks"
            referencedColumns: ["id"]
          },
        ]
      }
      user_daily_quote_pushes: {
        Row: {
          created_at: string
          daily_quote_id: string
          delivered_at: string | null
          id: string
          scheduled_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          daily_quote_id: string
          delivered_at?: string | null
          id?: string
          scheduled_at: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_quote_id?: string
          delivered_at?: string | null
          id?: string
          scheduled_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_daily_quote_pushes_daily_quote_id_fkey"
            columns: ["daily_quote_id"]
            isOneToOne: false
            referencedRelation: "daily_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_epic_rewards: {
        Row: {
          epic_id: string | null
          id: string
          is_equipped: boolean | null
          reward_id: string
          unlocked_at: string | null
          user_id: string
        }
        Insert: {
          epic_id?: string | null
          id?: string
          is_equipped?: boolean | null
          reward_id: string
          unlocked_at?: string | null
          user_id: string
        }
        Update: {
          epic_id?: string | null
          id?: string
          is_equipped?: boolean | null
          reward_id?: string
          unlocked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_epic_rewards_epic_id_fkey"
            columns: ["epic_id"]
            isOneToOne: false
            referencedRelation: "epics"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_epic_rewards_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "epic_rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_epic_rewards_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_reaction_budget: {
        Row: {
          budget_date: string
          id: string
          mentor_count: number | null
          pomodoro_count: number | null
          quest_count: number | null
          resist_count: number | null
          ritual_count: number | null
          total_count: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          budget_date?: string
          id?: string
          mentor_count?: number | null
          pomodoro_count?: number | null
          quest_count?: number | null
          resist_count?: number | null
          ritual_count?: number | null
          total_count?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          budget_date?: string
          id?: string
          mentor_count?: number | null
          pomodoro_count?: number | null
          quest_count?: number | null
          resist_count?: number | null
          ritual_count?: number | null
          total_count?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_reaction_history: {
        Row: {
          id: string
          moment_type: string | null
          reaction_id: string | null
          reaction_text_snapshot: string | null
          shown_at: string | null
          source_system: string
          tone_tag: string | null
          user_id: string
        }
        Insert: {
          id?: string
          moment_type?: string | null
          reaction_id?: string | null
          reaction_text_snapshot?: string | null
          shown_at?: string | null
          source_system: string
          tone_tag?: string | null
          user_id: string
        }
        Update: {
          id?: string
          moment_type?: string | null
          reaction_id?: string | null
          reaction_text_snapshot?: string | null
          shown_at?: string | null
          source_system?: string
          tone_tag?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_reaction_history_reaction_id_fkey"
            columns: ["reaction_id"]
            isOneToOne: false
            referencedRelation: "companion_reactions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_reflections: {
        Row: {
          ai_reply: string | null
          created_at: string
          id: string
          mood: string
          note: string | null
          reflection_date: string
          user_id: string
        }
        Insert: {
          ai_reply?: string | null
          created_at?: string
          id?: string
          mood: string
          note?: string | null
          reflection_date: string
          user_id: string
        }
        Update: {
          ai_reply?: string | null
          created_at?: string
          id?: string
          mood?: string
          note?: string | null
          reflection_date?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_welcome_images: {
        Row: {
          created_at: string | null
          generated_at: string | null
          id: string
          image_url: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          generated_at?: string | null
          id?: string
          image_url: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          generated_at?: string | null
          id?: string
          image_url?: string
          user_id?: string
        }
        Relationships: []
      }
      videos: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          id: string
          is_premium: boolean | null
          mentor_id: string | null
          tags: string[] | null
          thumbnail_url: string | null
          title: string
          video_url: string
        }
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_premium?: boolean | null
          mentor_id?: string | null
          tags?: string[] | null
          thumbnail_url?: string | null
          title: string
          video_url: string
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_premium?: boolean | null
          mentor_id?: string | null
          tags?: string[] | null
          thumbnail_url?: string | null
          title?: string
          video_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "videos_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
        ]
      }
      visual_assets: {
        Row: {
          asset_url: string
          created_at: string | null
          id: string
          is_premium: boolean | null
          primary_topic: string | null
          role: string
          topics: string[] | null
        }
        Insert: {
          asset_url: string
          created_at?: string | null
          id?: string
          is_premium?: boolean | null
          primary_topic?: string | null
          role: string
          topics?: string[] | null
        }
        Update: {
          asset_url?: string
          created_at?: string | null
          id?: string
          is_premium?: boolean | null
          primary_topic?: string | null
          role?: string
          topics?: string[] | null
        }
        Relationships: []
      }
      visual_mentors: {
        Row: {
          created_at: string | null
          id: string
          mentor_id: string | null
          visual_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          visual_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          visual_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "visual_mentors_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visual_mentors_visual_id_fkey"
            columns: ["visual_id"]
            isOneToOne: false
            referencedRelation: "visual_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      wallpaper_assets: {
        Row: {
          batch_label: string | null
          created_at: string
          desktop_focus_x: number
          desktop_focus_y: number
          generated_at: string
          generation_date: string
          generation_error: string | null
          id: string
          image_height: number
          image_url: string
          image_width: number
          mobile_focus_x: number
          mobile_focus_y: number
          page_key: string
          prompt_text: string
          prompt_version: number
          publish_state: string
          render_model: string
          source_kind: string
          storage_path: string
          updated_at: string
          validation_result: Json
          variant_key: string | null
        }
        Insert: {
          batch_label?: string | null
          created_at?: string
          desktop_focus_x?: number
          desktop_focus_y?: number
          generated_at?: string
          generation_date: string
          generation_error?: string | null
          id?: string
          image_height: number
          image_url: string
          image_width: number
          mobile_focus_x?: number
          mobile_focus_y?: number
          page_key: string
          prompt_text: string
          prompt_version?: number
          publish_state?: string
          render_model: string
          source_kind?: string
          storage_path: string
          updated_at?: string
          validation_result?: Json
          variant_key?: string | null
        }
        Update: {
          batch_label?: string | null
          created_at?: string
          desktop_focus_x?: number
          desktop_focus_y?: number
          generated_at?: string
          generation_date?: string
          generation_error?: string | null
          id?: string
          image_height?: number
          image_url?: string
          image_width?: number
          mobile_focus_x?: number
          mobile_focus_y?: number
          page_key?: string
          prompt_text?: string
          prompt_version?: number
          publish_state?: string
          render_model?: string
          source_kind?: string
          storage_path?: string
          updated_at?: string
          validation_result?: Json
          variant_key?: string | null
        }
        Relationships: []
      }
      weekly_recaps: {
        Row: {
          created_at: string
          gratitude_themes: string[] | null
          id: string
          mentor_insight: string | null
          mentor_story: string | null
          mood_data: Json | null
          stats: Json | null
          user_id: string
          viewed_at: string | null
          week_end_date: string
          week_start_date: string
          win_highlights: string[] | null
        }
        Insert: {
          created_at?: string
          gratitude_themes?: string[] | null
          id?: string
          mentor_insight?: string | null
          mentor_story?: string | null
          mood_data?: Json | null
          stats?: Json | null
          user_id: string
          viewed_at?: string | null
          week_end_date: string
          week_start_date: string
          win_highlights?: string[] | null
        }
        Update: {
          created_at?: string
          gratitude_themes?: string[] | null
          id?: string
          mentor_insight?: string | null
          mentor_story?: string | null
          mood_data?: Json | null
          stats?: Json | null
          user_id?: string
          viewed_at?: string | null
          week_end_date?: string
          week_start_date?: string
          win_highlights?: string[] | null
        }
        Relationships: []
      }
      written_content: {
        Row: {
          created_at: string | null
          id: string
          is_premium: boolean | null
          mode: string
          primary_topic: string | null
          text_content: string
          topics: string[] | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_premium?: boolean | null
          mode: string
          primary_topic?: string | null
          text_content: string
          topics?: string[] | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_premium?: boolean | null
          mode?: string
          primary_topic?: string | null
          text_content?: string
          topics?: string[] | null
        }
        Relationships: []
      }
      written_mentors: {
        Row: {
          created_at: string | null
          id: string
          mentor_id: string | null
          written_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          written_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          mentor_id?: string | null
          written_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "written_mentors_mentor_id_fkey"
            columns: ["mentor_id"]
            isOneToOne: false
            referencedRelation: "mentors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "written_mentors_written_id_fkey"
            columns: ["written_id"]
            isOneToOne: false
            referencedRelation: "written_content"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_events: {
        Row: {
          companion_id: string
          created_at: string
          event_metadata: Json | null
          event_type: string
          id: string
          idempotency_key: string | null
          user_id: string
          xp_earned: number
        }
        Insert: {
          companion_id: string
          created_at?: string
          event_metadata?: Json | null
          event_type: string
          id?: string
          idempotency_key?: string | null
          user_id: string
          xp_earned: number
        }
        Update: {
          companion_id?: string
          created_at?: string
          event_metadata?: Json | null
          event_type?: string
          id?: string
          idempotency_key?: string | null
          user_id?: string
          xp_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "xp_events_companion_id_fkey"
            columns: ["companion_id"]
            isOneToOne: false
            referencedRelation: "user_companion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "xp_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      zodiac_sign_content: {
        Row: {
          challenges: string[]
          compatible_signs: string[]
          created_at: string | null
          daily_practice: string
          id: string
          in_relationships: string
          in_wellness: string
          in_work: string
          overview: string
          placement: string
          sign: string
          strengths: string[]
          tagline: string
          title: string
        }
        Insert: {
          challenges?: string[]
          compatible_signs?: string[]
          created_at?: string | null
          daily_practice: string
          id?: string
          in_relationships: string
          in_wellness: string
          in_work: string
          overview: string
          placement: string
          sign: string
          strengths?: string[]
          tagline: string
          title: string
        }
        Update: {
          challenges?: string[]
          compatible_signs?: string[]
          created_at?: string | null
          daily_practice?: string
          id?: string
          in_relationships?: string
          in_wellness?: string
          in_work?: string
          overview?: string
          placement?: string
          sign?: string
          strengths?: string[]
          tagline?: string
          title?: string
        }
        Relationships: []
      }
    }
    Views: {
      cosmiq_live_wallpaper_manifest_v: Omit<Database["public"]["Views"]["live_wallpaper_manifest_v"], "Relationships"> & { Relationships: [] }
      live_wallpaper_manifest_v: {
        Row: {
          assignment_source: string | null
          desktop_focus_x: number | null
          desktop_focus_y: number | null
          for_date: string | null
          image_url: string | null
          mobile_focus_x: number | null
          mobile_focus_y: number | null
          page_key: string | null
          updated_at: string | null
        }
        Relationships: []
      }
      rhythm_tracks_with_scores: {
        Row: {
          audio_url: string | null
          bpm: number | null
          created_at: string | null
          difficulty_tier: string | null
          downvotes: number | null
          duration_seconds: number | null
          genre: string | null
          id: string | null
          is_active: boolean | null
          play_count: number | null
          prompt: string | null
          score: number | null
          storage_path: string | null
          upvotes: number | null
        }
        Relationships: []
      }
      user_achievement_stats: {
        Row: {
          bronze_count: number | null
          gold_count: number | null
          platinum_count: number | null
          silver_count: number | null
          total_achievements: number | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      companion_editable_blocks: {
        Args: { p_zone: string }
        Returns: { id: string; title: string; day: string; at_time: string; minutes: number | null; revision: string }[]
      }
      companion_unschedule_blocks: { Args: { p_zone: string; p_blocks: Json }; Returns: number }

      cosmiq_move_session: { Args: { p_id: string; p_from: string; p_to: string }; Returns: undefined }
      get_cosmiq_daily_xp_allowance: { Args: Record<PropertyKey, never>; Returns: Json }
      get_companion_cinema_statuses: {
        Args: { p_companion_id: string }
        Returns: { event_id: string; event_type: string; event_key: string; category: string; rarity: string; status: string; boundary_level: number; title: string; reveal_copy: string; ready_at: string | null; revealed_at: string | null }[]
      }

      save_cosmiq_story_reading: {
        Args: { p_source_type: string; p_source_id: string; p_position?: number; p_finished?: boolean }
        Returns: { user_id: string; companion_id: string; source_type: string; source_id: string; position: number; finished_at: string | null; last_opened_at: string }
      }
      save_cosmiq_goal_milestone: {
        Args: { p_epic_id: string; p_milestone_id: string | null; p_request_id?: string | null; p_details: Json }
        Returns: Database["public"]["Tables"]["epic_milestones"]["Row"]
      }
      configure_cosmiq_goal_milestones: {
        Args: { p_epic_id: string; p_order?: string[] | null; p_use_weighted?: boolean }
        Returns: undefined
      }
      sync_core_badges: { Args: Record<PropertyKey, never>; Returns: undefined }
      claim_astral_keepsakes: { Args: { p_theme: string }; Returns: number }
      set_equipped_collection_reward: { Args: { p_reward_id: string; p_equip: boolean }; Returns: undefined }
      set_equipped_companion_skin: { Args: { p_skin_id?: string | null }; Returns: undefined }
      quest_checkin_candidates: { Args: { p_zone: string }; Returns: Database["public"]["Tables"]["daily_tasks"]["Row"][] }
      claim_quest_checkin: { Args: { p_task: string; p_day: string; p_time: string | null; p_duration: number | null; p_zone: string; p_token: string }; Returns: boolean }
      agenda_milestone_credit: { Args: { task: Database["public"]["Tables"]["daily_tasks"]["Row"] }; Returns: Json }
      answer_quest_checkin: { Args: { p_task: string; p_day: string; p_time: string | null; p_duration: number | null; p_token: string; p_answer: string; p_minutes: number | null }; Returns: undefined }
      campaign_milestone_activity: { Args: { p_epic: string }; Returns: Json }
      add_milestone_session: { Args: {p_milestone:string; p_source:string; p_day:string; p_time:string; p_minutes:number; p_id:string}; Returns:string }
      decide_campaign_ritual_transition: { Args: { p_previous: string; p_next: string; p_habit: string; p_notes: string; p_original: string; p_keep: boolean }; Returns: undefined }
      create_manual_campaign_with_milestones: { Args: { p_plan: Json }; Returns: Json }
      create_manual_campaign: { Args: { p_plan: Json }; Returns: Json }
      record_companion_interaction: {
        Args: {
          p_answer_key?: string | null
          p_companion_id: string
          p_kind: string
          p_local_date?: string
          p_prompt_key?: string | null
          p_stage?: number
        }
        Returns: {
          bond_level: number
          counted: boolean
          last_interaction_at: string
          total_interactions: number
        }[]
      }
      award_companion_attribute: {
        Args: {
          p_amount: number
          p_apply_echo_gains?: boolean
          p_attribute: string
          p_source_event: string
          p_source_key: string
        }
        Returns: {
          attribute_after: number
          attribute_before: number
          awarded_amount: number
          cap_applied: boolean
          echo_amount: number
          was_duplicate: boolean
        }[]
      }
      award_xp_v2: {
        Args: {
          p_event_metadata?: Json
          p_event_type: string
          p_idempotency_key?: string
          p_xp_amount: number
        }
        Returns: {
          cap_applied: boolean
          claimed_stage_after: number
          earned_level_after: number
          earned_tier_after: string
          level_after: number
          level_before: number
          next_threshold: number | null
          pending_evolution_count: number
          should_evolve: boolean
          tier_after: string
          tier_before: string
          xp_after: number
          xp_awarded: number
          xp_before: number
        }[]
      }
      complete_daily_mission_with_xp: {
        Args: {
          p_completion_source?: string
          p_mission_id: string
          p_progress_current?: number
        }
        Returns: {
          cap_applied: boolean
          claimed_stage_after: number | null
          completed_at: string | null
          earned_level_after: number | null
          earned_tier_after: string | null
          level_after: number | null
          level_before: number | null
          message: string | null
          mission_id: string | null
          next_threshold: number | null
          pending_evolution_count: number | null
          should_evolve: boolean
          status: string
          tier_after: string | null
          tier_before: string | null
          xp_after: number | null
          xp_awarded: number
          xp_before: number | null
        }[]
      }
      complete_focus_session_with_task_actual_time: {
        Args: {
          p_actual_duration: number
          p_distractions_count: number
          p_session_id: string
          p_xp_earned: number
        }
        Returns: Json
      }
      complete_focus_session_v2: {
        Args: {
          p_actual_duration: number
          p_distractions_count: number
          p_session_id: string
          p_xp_earned: number
        }
        Returns: Json
      }
      reconcile_planner_completion_xp: {
        Args: {
          p_task_id?: string | null
          p_habit_id?: string | null
          p_date?: string | null
        }
        Returns: number
      }
      apply_referral_code_secure: {
        Args: { p_referral_code: string }
        Returns: {
          message: string
          success: boolean
        }[]
      }
      get_applied_referral_code_state: {
        Args: { p_user_id: string }
        Returns: {
          affiliate_provider: string | null
          apple_offer_campaign_identifier: string | null
          apple_offer_code_expires_at: string | null
          apple_offer_code_status: string | null
          code: string | null
          is_active: boolean
          is_apple_offer_eligible: boolean
          owner_type: string | null
        }[]
      }
      get_remaining_today_badge_count: {
        Args: { p_now?: string; p_user_id?: string }
        Returns: number
      }
      mark_all_push_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mark_push_notification_opened: {
        Args: { p_queue_id: string }
        Returns: undefined
      }
      mark_push_notification_read: {
        Args: { p_queue_id: string }
        Returns: undefined
      }
      record_early_access_signup: {
        Args: {
          p_email: string
          p_referrer?: string | null
          p_request_metadata?: Json
          p_source?: string | null
          p_user_agent?: string | null
        }
        Returns: {
          created_at: string
          email: string
          id: string
          last_signup_at: string
          owner_notification_error: string | null
          owner_notification_status: string
          owner_notified_at: string | null
          referrer: string | null
          request_metadata: Json
          signup_count: number
          source: string | null
          status: string
          updated_at: string
          user_agent: string | null
        }
      }
      apply_companion_preset_selection: {
        Args: {
          p_companion_id: string
          p_core_element: string
          p_current_image_url: string
          p_current_stage: number
          p_favorite_color: string
          p_initial_image_url: string
          p_preset_id: string
          p_spirit_animal: string
          p_story_tone: string
        }
        Returns: {
          core_element: string
          current_image_url: string
          current_stage: number
          favorite_color: string
          id: string
          initial_image_url: string
          preset_id: string
          spirit_animal: string
          story_tone: string
        }[]
      }
      hatch_companion_with_preset: {
        Args: {
          p_companion_id: string
          p_core_element: string
          p_current_image_url: string
          p_current_image_focal_x: number | null
          p_current_image_focal_y: number | null
          p_favorite_color: string
          p_initial_image_url: string
          p_initial_image_focal_x: number | null
          p_initial_image_focal_y: number | null
          p_preset_id: string
          p_spirit_animal: string
          p_story_tone: string
          p_xp_at_evolution: number
        }
        Returns: {
          core_element: string
          current_image_focal_x: number | null
          current_image_focal_y: number | null
          current_image_url: string
          current_stage: number
          evolution_id: string
          favorite_color: string
          id: string
          initial_image_focal_x: number | null
          initial_image_focal_y: number | null
          initial_image_url: string
          preset_id: string
          spirit_animal: string
          story_tone: string
        }[]
      }
      consume_companion_regeneration: {
        Args: {
          p_companion_id: string
          p_image_focal_x: number | null
          p_image_focal_y: number | null
          p_image_url: string
        }
        Returns: {
          current_image_focal_x: number | null
          current_image_focal_y: number | null
          current_image_url: string
          image_regenerations_used: number
        }[]
      }
      claim_push_device_token: {
        Args: {
          p_device_token: string
          p_installation_id: string
          p_platform: string
          p_user_agent?: string | null
        }
        Returns: {
          created_at: string
          device_token: string
          id: string
          installation_id: string | null
          platform: string
          updated_at: string
          user_agent: string | null
          user_id: string
        }
      }
      mark_companion_active: {
        Args: never
        Returns: string
      }
      accept_companion_narrative_side_quest: {
        Args: { p_choice_id: string }
        Returns: Database["public"]["Tables"]["daily_tasks"]["Row"]
      }
      record_companion_narrative_choice: {
        Args: {
          p_chapter_number?: number | null
          p_companion_id: string
          p_companion_reply?: string | null
          p_consequence_tags?: string[]
          p_epic_id?: string | null
          p_memory_key: string
          p_memory_summary: string
          p_memory_type: string
          p_option_key: string
          p_option_label: string
          p_prompt_key: string
          p_prompt_text: string
          p_response_note?: string | null
          p_side_quest_title?: string | null
          p_source_id: string
          p_source_type: string
          p_stage?: number | null
        }
        Returns: {
          chapter_number: number | null
          companion_id: string
          companion_reply: string | null
          consequence_tags: string[]
          created_at: string
          epic_id: string | null
          id: string
          option_key: string
          option_label: string
          prompt_key: string
          prompt_text: string
          response_note: string | null
          side_quest_status: string
          side_quest_task_id: string | null
          side_quest_title: string | null
          source_id: string
          source_type: string
          stage: number | null
          updated_at: string
          user_id: string
        }
      }
      mark_companion_evolution_animation_presented: {
        Args: { p_evolution_id: string }
        Returns: {
          animation_presented_at: string
          id: string
        }[]
      }
      mark_weekly_recap_viewed: {
        Args: { p_recap_id: string }
        Returns: string
      }
      cleanup_old_audit_logs: { Args: never; Returns: undefined }
      cleanup_old_influencer_logs: { Args: never; Returns: undefined }
      count_user_epics: { Args: { p_user_id: string }; Returns: number }
      get_daily_mission_pulse: {
        Args: { p_mission_date: string }
        Returns: {
          caller_faction: string | null
          faction_completion_percentage: number
          faction_vs_network_average_pp: number
          mission_date: string
          network_average_completion_percentage: number
        }[]
      }
      create_companion_if_not_exists: {
        Args: {
          p_core_element: string
          p_current_image_url: string
          p_current_image_focal_x: number | null
          p_current_image_focal_y: number | null
          p_eye_color: string
          p_favorite_color: string
          p_fur_color: string
          p_initial_image_url: string
          p_initial_image_focal_x: number | null
          p_initial_image_focal_y: number | null
          p_preset_id: string | null
          p_spirit_animal: string
          p_story_tone: string
          p_user_id: string
          p_image_lineage_metadata: Json | null
          p_visual_identity_profile: Json | null
        }
        Returns: {
          body: number
          core_element: string
          created_at: string
          current_image_focal_x: number | null
          current_image_focal_y: number | null
          current_image_url: string
          current_mood: string
          current_stage: number
          current_xp: number
          eye_color: string
          favorite_color: string
          fur_color: string
          id: string
          image_lineage_metadata: Json | null
          initial_image_focal_x: number | null
          initial_image_focal_y: number | null
          initial_image_url: string
          is_new: boolean
          last_energy_update: string
          last_mood_update: string
          mind: number
          preset_id: string | null
          soul: number
          spirit_animal: string
          story_tone: string
          updated_at: string
          user_id: string
          visual_identity_profile: Json | null
        }[]
      }
      delete_user_account: { Args: { p_user_id: string }; Returns: undefined }
      find_community_by_invite_code: {
        Args: { p_invite_code: string }
        Returns: {
          avatar_url: string
          description: string
          id: string
          is_public: boolean
          name: string
          theme_color: string
        }[]
      }
      generate_referral_code: { Args: never; Returns: string }
      get_commission_rate: {
        Args: { p_plan: string; p_referral_code_id: string }
        Returns: number
      }
      get_next_evolution_threshold: {
        Args: { current_stage: number }
        Returns: number
      }
      get_shared_epic_path_markers: {
        Args: { p_epic_id: string }
        Returns: {
          companion_image_focal_x: number | null
          companion_image_focal_y: number | null
          companion_image_url: string | null
          companion_mood: string | null
          display_name: string
          is_current_user: boolean
          is_owner: boolean
          joined_at: string | null
          last_activity_at: string | null
          progress_percentage: number
          user_id: string
        }[]
      }
      get_user_display_info: {
        Args: { p_user_ids: string[] }
        Returns: {
          display_name: string
          faction: string
          user_id: string
        }[]
      }
      get_user_id: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_community_admin: {
        Args: { p_community_id: string; p_user_id: string }
        Returns: boolean
      }
      is_community_member: {
        Args: { p_community_id: string; p_user_id: string }
        Returns: boolean
      }
      is_community_member_safe: {
        Args: { p_community_id: string; p_user_id: string }
        Returns: boolean
      }
      is_community_public: {
        Args: { p_community_id: string }
        Returns: boolean
      }
      is_service_role: { Args: never; Returns: boolean }
      join_community_by_id: { Args: { p_community_id: string }; Returns: Json }
      join_epic_by_invite_code: {
        Args: { p_invite_code: string }
        Returns: {
          code: string
          copied_habit_count: number
          epic_id: string | null
          epic_title: string | null
          message: string
          success: boolean
        }[]
      }
      request_companion_evolution_job: {
        Args: Record<string, never>
        Returns: {
          job_id: string
          requested_stage: number
          status: string
        }[]
      }
      repair_auto_advanced_companion_state: {
        Args: { p_companion_id: string }
        Returns: {
          current_image_focal_x: number | null
          current_image_focal_y: number | null
          current_image_url: string | null
          current_stage: number
          last_real_stage: number
          repaired: boolean
        }[]
      }
      should_evolve: {
        Args: { current_stage: number; current_xp: number }
        Returns: boolean
      }
      validate_referral_code_public: {
        Args: { p_code: string }
        Returns: {
          code: string
          is_valid: boolean
          owner_type: string
        }[]
      }
      validate_referral_code_secure: {
        Args: { p_code: string }
        Returns: {
          code_id: string
          is_valid: boolean
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
