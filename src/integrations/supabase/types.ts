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
      active_sessions: {
        Row: {
          completed: boolean | null
          device_token: string
          game_type: string
          id: string
          last_activity_at: string
          mode: string | null
          moves_count: number | null
          puzzle_date: string
          started_at: string
          user_id: string | null
          won: boolean | null
          word_length: number | null
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          device_token: string
          game_type: string
          id?: string
          last_activity_at?: string
          mode?: string | null
          moves_count?: number | null
          puzzle_date: string
          started_at?: string
          user_id?: string | null
          won?: boolean | null
          word_length?: number | null
        }
        Update: {
          completed?: boolean | null
          device_token?: string
          game_type?: string
          id?: string
          last_activity_at?: string
          mode?: string | null
          moves_count?: number | null
          puzzle_date?: string
          started_at?: string
          user_id?: string | null
          won?: boolean | null
          word_length?: number | null
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          user_id?: string
        }
        Relationships: []
      }
      admin_config: {
        Row: {
          description: string | null
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      admin_dictionary: {
        Row: {
          ban_reason: string | null
          complaint_count: number | null
          created_at: string
          first_seen: string | null
          frequency_score: number | null
          id: string
          is_banned: boolean
          last_seen: string | null
          updated_at: string
          word: string
          word_length: number
        }
        ComputedFields: never
        Insert: {
          ban_reason?: string | null
          complaint_count?: number | null
          created_at?: string
          first_seen?: string | null
          frequency_score?: number | null
          id?: string
          is_banned?: boolean
          last_seen?: string | null
          updated_at?: string
          word: string
          word_length: number
        }
        Update: {
          ban_reason?: string | null
          complaint_count?: number | null
          created_at?: string
          first_seen?: string | null
          frequency_score?: number | null
          id?: string
          is_banned?: boolean
          last_seen?: string | null
          updated_at?: string
          word?: string
          word_length?: number
        }
        Relationships: []
      }
      admin_puzzle_vault: {
        Row: {
          created_at: string | null
          created_by: string | null
          generated_at: string | null
          generation_batch: string | null
          goal_word: string
          id: string
          is_active: boolean | null
          last_served_date: string | null
          min_distance: number
          puzzle_index: number
          quality_score: number | null
          start_word: string
          theme_tags: string[] | null
          word_length: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          generated_at?: string | null
          generation_batch?: string | null
          goal_word: string
          id?: string
          is_active?: boolean | null
          last_served_date?: string | null
          min_distance: number
          puzzle_index: number
          quality_score?: number | null
          start_word: string
          theme_tags?: string[] | null
          word_length: number
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          generated_at?: string | null
          generation_batch?: string | null
          goal_word?: string
          id?: string
          is_active?: boolean | null
          last_served_date?: string | null
          min_distance?: number
          puzzle_index?: number
          quality_score?: number | null
          start_word?: string
          theme_tags?: string[] | null
          word_length?: number
        }
        Relationships: []
      }
      admin_puzzles: {
        Row: {
          avg_branching_factor: number | null
          created_at: string
          created_by: string | null
          goal_word: string
          health_score: number | null
          id: string
          max_moves: number
          min_distance: number
          puzzle_index: number | null
          scheduled_date: string | null
          shortest_path_count: number | null
          start_word: string
          status: Database["public"]["Enums"]["puzzle_status"]
          theme_tags: string[] | null
          updated_at: string
          variant: Database["public"]["Enums"]["puzzle_variant"]
          word_length: number
        }
        ComputedFields: never
        Insert: {
          avg_branching_factor?: number | null
          created_at?: string
          created_by?: string | null
          goal_word: string
          health_score?: number | null
          id?: string
          max_moves: number
          min_distance: number
          puzzle_index?: number | null
          scheduled_date?: string | null
          shortest_path_count?: number | null
          start_word: string
          status?: Database["public"]["Enums"]["puzzle_status"]
          theme_tags?: string[] | null
          updated_at?: string
          variant: Database["public"]["Enums"]["puzzle_variant"]
          word_length: number
        }
        Update: {
          avg_branching_factor?: number | null
          created_at?: string
          created_by?: string | null
          goal_word?: string
          health_score?: number | null
          id?: string
          max_moves?: number
          min_distance?: number
          puzzle_index?: number | null
          scheduled_date?: string | null
          shortest_path_count?: number | null
          start_word?: string
          status?: Database["public"]["Enums"]["puzzle_status"]
          theme_tags?: string[] | null
          updated_at?: string
          variant?: Database["public"]["Enums"]["puzzle_variant"]
          word_length?: number
        }
        Relationships: []
      }
      api_rate_limits: {
        Row: {
          endpoint: string
          id: string
          last_request: string | null
          request_count: number | null
          user_id: string | null
          window_start: string | null
        }
        ComputedFields: never
        Insert: {
          endpoint: string
          id?: string
          last_request?: string | null
          request_count?: number | null
          user_id?: string | null
          window_start?: string | null
        }
        Update: {
          endpoint?: string
          id?: string
          last_request?: string | null
          request_count?: number | null
          user_id?: string | null
          window_start?: string | null
        }
        Relationships: []
      }
      app_activity: {
        Row: {
          activity_type: string
          created_at: string
          game: string
          id: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_type?: string
          created_at?: string
          game: string
          id?: string
          payload?: NonNullable<Json>
          user_id: string
        }
        Update: {
          activity_type?: string
          created_at?: string
          game?: string
          id?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      arcade_completions: {
        Row: {
          completed_at: string
          date_local: string
          id: string
          moves: number
          session_id: string
          user_id: string
          word_chain: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          date_local: string
          id?: string
          moves: number
          session_id: string
          user_id: string
          word_chain?: NonNullable<Json>
        }
        Update: {
          completed_at?: string
          date_local?: string
          id?: string
          moves?: number
          session_id?: string
          user_id?: string
          word_chain?: NonNullable<Json>
        }
        Relationships: []
      }
      arcade_daily: {
        Row: {
          created_at: string
          date_local: string
          goal_word: string
          id: string
          min_distance: number
          puzzle_number: number
          start_word: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_local: string
          goal_word: string
          id?: string
          min_distance: number
          puzzle_number: number
          start_word: string
        }
        Update: {
          created_at?: string
          date_local?: string
          goal_word?: string
          id?: string
          min_distance?: number
          puzzle_number?: number
          start_word?: string
        }
        Relationships: []
      }
      clash_matches: {
        Row: {
          completed_at: string | null
          created_at: string
          current_turn: string | null
          grid_seed: string
          grid_state: NonNullable<Json>
          id: string
          invite_code: string | null
          is_bot_match: boolean
          moves_a: number
          moves_b: number
          ownership: NonNullable<Json>
          player_a: string
          player_b: string | null
          status: string
          tiles_a: number
          tiles_b: number
          total_word_length_a: number
          total_word_length_b: number
          turn_deadline: string | null
          updated_at: string
          used_words: NonNullable<Json>
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_turn?: string | null
          grid_seed: string
          grid_state?: NonNullable<Json>
          id?: string
          invite_code?: string | null
          is_bot_match?: boolean
          moves_a?: number
          moves_b?: number
          ownership?: NonNullable<Json>
          player_a: string
          player_b?: string | null
          status?: string
          tiles_a?: number
          tiles_b?: number
          total_word_length_a?: number
          total_word_length_b?: number
          turn_deadline?: string | null
          updated_at?: string
          used_words?: NonNullable<Json>
          winner_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_turn?: string | null
          grid_seed?: string
          grid_state?: NonNullable<Json>
          id?: string
          invite_code?: string | null
          is_bot_match?: boolean
          moves_a?: number
          moves_b?: number
          ownership?: NonNullable<Json>
          player_a?: string
          player_b?: string | null
          status?: string
          tiles_a?: number
          tiles_b?: number
          total_word_length_a?: number
          total_word_length_b?: number
          turn_deadline?: string | null
          updated_at?: string
          used_words?: NonNullable<Json>
          winner_id?: string | null
        }
        Relationships: []
      }
      clash_moves: {
        Row: {
          bonus_claims: NonNullable<Json>
          created_at: string
          grid_snapshot: NonNullable<Json>
          id: string
          match_id: string
          move_number: number
          ownership_snapshot: NonNullable<Json>
          player_id: string
          tiles_claimed: NonNullable<Json>
          tiles_used: NonNullable<Json>
          word: string
        }
        ComputedFields: never
        Insert: {
          bonus_claims?: NonNullable<Json>
          created_at?: string
          grid_snapshot?: NonNullable<Json>
          id?: string
          match_id: string
          move_number: number
          ownership_snapshot?: NonNullable<Json>
          player_id: string
          tiles_claimed?: NonNullable<Json>
          tiles_used?: NonNullable<Json>
          word: string
        }
        Update: {
          bonus_claims?: NonNullable<Json>
          created_at?: string
          grid_snapshot?: NonNullable<Json>
          id?: string
          match_id?: string
          move_number?: number
          ownership_snapshot?: NonNullable<Json>
          player_id?: string
          tiles_claimed?: NonNullable<Json>
          tiles_used?: NonNullable<Json>
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "clash_moves_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "clash_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          description: string | null
          enabled: boolean
          id: string
          key: string
          rollout_percentage: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          enabled?: boolean
          id?: string
          key: string
          rollout_percentage?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string | null
          enabled?: boolean
          id?: string
          key?: string
          rollout_percentage?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      grid_daily_leaderboard: {
        Row: {
          completed_at: string
          created_at: string
          date_local: string
          id: string
          initials: string | null
          moves: number
          rank: number | null
          time_to_complete_ms: number | null
          user_id: string
          words_used: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          created_at?: string
          date_local: string
          id?: string
          initials?: string | null
          moves: number
          rank?: number | null
          time_to_complete_ms?: number | null
          user_id: string
          words_used: number
        }
        Update: {
          completed_at?: string
          created_at?: string
          date_local?: string
          id?: string
          initials?: string | null
          moves?: number
          rank?: number | null
          time_to_complete_ms?: number | null
          user_id?: string
          words_used?: number
        }
        Relationships: []
      }
      grid_sessions: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          date_local: string
          id: string
          moves: number
          session_id: string
          started_at: string
          time_to_complete_ms: number | null
          user_id: string
          won: boolean | null
          words_used: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          date_local: string
          id?: string
          moves?: number
          session_id: string
          started_at?: string
          time_to_complete_ms?: number | null
          user_id: string
          won?: boolean | null
          words_used?: number
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          date_local?: string
          id?: string
          moves?: number
          session_id?: string
          started_at?: string
          time_to_complete_ms?: number | null
          user_id?: string
          won?: boolean | null
          words_used?: number
        }
        Relationships: []
      }
      measured_attempts: {
        Row: {
          band: string
          chosen: NonNullable<Json>
          error_abs_int: number
          id: string
          is_exact: boolean
          puzzle_id: string
          result_value_int: number
          score_int: number
          share_string: string
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          band: string
          chosen: NonNullable<Json>
          error_abs_int: number
          id?: string
          is_exact?: boolean
          puzzle_id: string
          result_value_int: number
          score_int: number
          share_string: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          band?: string
          chosen?: NonNullable<Json>
          error_abs_int?: number
          id?: string
          is_exact?: boolean
          puzzle_id?: string
          result_value_int?: number
          score_int?: number
          share_string?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "measured_attempts_puzzle_id_fkey"
            columns: ["puzzle_id"]
            isOneToOne: false
            referencedRelation: "measured_daily_puzzles"
            referencedColumns: ["id"]
          },
        ]
      }
      measured_audit_log: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      measured_category_usage: {
        Row: {
          category: string
          last_used_date: string | null
          updated_at: string
          usage_count_30d: number
          usage_count_7d: number
        }
        ComputedFields: never
        Insert: {
          category: string
          last_used_date?: string | null
          updated_at?: string
          usage_count_30d?: number
          usage_count_7d?: number
        }
        Update: {
          category?: string
          last_used_date?: string | null
          updated_at?: string
          usage_count_30d?: number
          usage_count_7d?: number
        }
        Relationships: []
      }
      measured_daily_puzzles: {
        Row: {
          created_at: string
          difficulty: string
          fact_id: string
          id: string
          is_published: boolean
          puzzle_date: string
          seed: string | null
          solution: NonNullable<Json>
          target_value_int: number
          template_id: string
          tiles: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difficulty?: string
          fact_id: string
          id?: string
          is_published?: boolean
          puzzle_date: string
          seed?: string | null
          solution: NonNullable<Json>
          target_value_int: number
          template_id: string
          tiles: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          difficulty?: string
          fact_id?: string
          id?: string
          is_published?: boolean
          puzzle_date?: string
          seed?: string | null
          solution?: NonNullable<Json>
          target_value_int?: number
          template_id?: string
          tiles?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "measured_daily_puzzles_fact_id_fkey"
            columns: ["fact_id"]
            isOneToOne: false
            referencedRelation: "measured_fact_bank"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "measured_daily_puzzles_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "measured_puzzle_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      measured_fact_bank: {
        Row: {
          canonical_value_int: number
          category: string
          clue_text: string
          created_at: string
          id: string
          is_auto_ingested: boolean
          last_used_date: string | null
          reveal_blurb: string
          rounding_note: string | null
          source_1: string
          source_2: string | null
          source_candidate_id: string | null
          status: string
          times_used: number
          title: string
          unit_label: string
          updated_at: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          canonical_value_int: number
          category: string
          clue_text: string
          created_at?: string
          id?: string
          is_auto_ingested?: boolean
          last_used_date?: string | null
          reveal_blurb: string
          rounding_note?: string | null
          source_1: string
          source_2?: string | null
          source_candidate_id?: string | null
          status?: string
          times_used?: number
          title: string
          unit_label: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          canonical_value_int?: number
          category?: string
          clue_text?: string
          created_at?: string
          id?: string
          is_auto_ingested?: boolean
          last_used_date?: string | null
          reveal_blurb?: string
          rounding_note?: string | null
          source_1?: string
          source_2?: string | null
          source_candidate_id?: string | null
          status?: string
          times_used?: number
          title?: string
          unit_label?: string
          updated_at?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      measured_fact_candidates: {
        Row: {
          category: string
          clue_text: string
          confidence_score: number
          created_at: string
          id: string
          normalized_value_int: number
          raw_unit: string | null
          raw_value: number
          reference_count: number
          reveal_blurb: string
          reviewed_at: string | null
          reviewed_by: string | null
          sanity_flags: NonNullable<Json>
          source_entity_id: string | null
          source_name: string
          source_property_id: string | null
          sources: NonNullable<Json>
          status: string
          title: string
          unit_label: string
        }
        ComputedFields: never
        Insert: {
          category: string
          clue_text: string
          confidence_score?: number
          created_at?: string
          id?: string
          normalized_value_int: number
          raw_unit?: string | null
          raw_value: number
          reference_count?: number
          reveal_blurb: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sanity_flags?: NonNullable<Json>
          source_entity_id?: string | null
          source_name?: string
          source_property_id?: string | null
          sources?: NonNullable<Json>
          status?: string
          title: string
          unit_label: string
        }
        Update: {
          category?: string
          clue_text?: string
          confidence_score?: number
          created_at?: string
          id?: string
          normalized_value_int?: number
          raw_unit?: string | null
          raw_value?: number
          reference_count?: number
          reveal_blurb?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sanity_flags?: NonNullable<Json>
          source_entity_id?: string | null
          source_name?: string
          source_property_id?: string | null
          sources?: NonNullable<Json>
          status?: string
          title?: string
          unit_label?: string
        }
        Relationships: []
      }
      measured_puzzle_templates: {
        Row: {
          allow_negative_intermediate: boolean
          created_at: string
          equation_display: string
          id: string
          max_tile: number
          min_tile: number
          operators: NonNullable<Json>
          slot_count: number
          template_key: string
          tile_count: number
        }
        ComputedFields: never
        Insert: {
          allow_negative_intermediate?: boolean
          created_at?: string
          equation_display?: string
          id?: string
          max_tile?: number
          min_tile?: number
          operators?: NonNullable<Json>
          slot_count?: number
          template_key: string
          tile_count?: number
        }
        Update: {
          allow_negative_intermediate?: boolean
          created_at?: string
          equation_display?: string
          id?: string
          max_tile?: number
          min_tile?: number
          operators?: NonNullable<Json>
          slot_count?: number
          template_key?: string
          tile_count?: number
        }
        Relationships: []
      }
      morph_attempts: {
        Row: {
          best: number | null
          board: string
          device: string
          finished_at: string | null
          first_day: string | null
          hard: boolean
          hints: number
          id: string
          mode: string
          moves: number
          opened_at: string
          opened_on: string
          played_at: string | null
          played_on: string | null
          prev_any: string | null
          prev_board: string | null
          prev_game: string | null
          puzzle_day: string | null
          rejected: number
          rev: number
          reveals: number
          score: number | null
          seconds: number | null
          signed_in: boolean
          undos: number
          unknown_words: number
          won: boolean
        }
        ComputedFields: never
        Insert: {
          best?: number | null
          board: string
          device: string
          finished_at?: string | null
          first_day?: string | null
          hard?: boolean
          hints?: number
          id: string
          mode: string
          moves?: number
          opened_at?: string
          opened_on: string
          played_at?: string | null
          played_on?: string | null
          prev_any?: string | null
          prev_board?: string | null
          prev_game?: string | null
          puzzle_day?: string | null
          rejected?: number
          rev?: number
          reveals?: number
          score?: number | null
          seconds?: number | null
          signed_in?: boolean
          undos?: number
          unknown_words?: number
          won?: boolean
        }
        Update: {
          best?: number | null
          board?: string
          device?: string
          finished_at?: string | null
          first_day?: string | null
          hard?: boolean
          hints?: number
          id?: string
          mode?: string
          moves?: number
          opened_at?: string
          opened_on?: string
          played_at?: string | null
          played_on?: string | null
          prev_any?: string | null
          prev_board?: string | null
          prev_game?: string | null
          puzzle_day?: string | null
          rejected?: number
          rev?: number
          reveals?: number
          score?: number | null
          seconds?: number | null
          signed_in?: boolean
          undos?: number
          unknown_words?: number
          won?: boolean
        }
        Relationships: []
      }
      morph_members: {
        Row: {
          club: string
          joined: string
          nickname: string
          player: string
        }
        ComputedFields: never
        Insert: {
          club: string
          joined?: string
          nickname: string
          player: string
        }
        Update: {
          club?: string
          joined?: string
          nickname?: string
          player?: string
        }
        Relationships: []
      }
      morph_player_progress: {
        Row: {
          data: NonNullable<Json>
          revision: number
          slot: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          revision: number
          slot: string
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          revision?: number
          slot?: string
          user_id?: string
        }
        Relationships: []
      }
      morph_totals: {
        Row: {
          day: string
          event: string
          game: string
          source: string
          total: number
        }
        ComputedFields: never
        Insert: {
          day: string
          event: string
          game: string
          source: string
          total: number
        }
        Update: {
          day?: string
          event?: string
          game?: string
          source?: string
          total?: number
        }
        Relationships: []
      }
      morphcode_friends: {
        Row: {
          created_at: string
          friend_id: string
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          friend_id: string
          id?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          friend_id?: string
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      morphcode_guesses: {
        Row: {
          created_at: string
          exact_count: number
          guess: string[]
          guess_number: number
          id: string
          is_solve: boolean
          player_id: string
          round_id: string
          shifted_count: number
          time_taken_ms: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exact_count?: number
          guess: string[]
          guess_number: number
          id?: string
          is_solve?: boolean
          player_id: string
          round_id: string
          shifted_count?: number
          time_taken_ms?: number
        }
        Update: {
          created_at?: string
          exact_count?: number
          guess?: string[]
          guess_number?: number
          id?: string
          is_solve?: boolean
          player_id?: string
          round_id?: string
          shifted_count?: number
          time_taken_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "morphcode_guesses_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "morphcode_rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      morphcode_matches: {
        Row: {
          completed_at: string | null
          created_at: string
          current_round: number
          id: string
          invite_code: string | null
          is_bot_match: boolean
          player_a: string
          player_b: string | null
          round_wins_a: number
          round_wins_b: number
          rounds_to_win: number
          status: string
          timer_mode: string
          turn_time_seconds: number
          updated_at: string
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_round?: number
          id?: string
          invite_code?: string | null
          is_bot_match?: boolean
          player_a: string
          player_b?: string | null
          round_wins_a?: number
          round_wins_b?: number
          rounds_to_win?: number
          status?: string
          timer_mode?: string
          turn_time_seconds?: number
          updated_at?: string
          winner_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_round?: number
          id?: string
          invite_code?: string | null
          is_bot_match?: boolean
          player_a?: string
          player_b?: string | null
          round_wins_a?: number
          round_wins_b?: number
          rounds_to_win?: number
          status?: string
          timer_mode?: string
          turn_time_seconds?: number
          updated_at?: string
          winner_id?: string | null
        }
        Relationships: []
      }
      morphcode_matchmaking: {
        Row: {
          id: string
          joined_at: string
          timer_mode: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          joined_at?: string
          timer_mode?: string
          user_id: string
        }
        Update: {
          id?: string
          joined_at?: string
          timer_mode?: string
          user_id?: string
        }
        Relationships: []
      }
      morphcode_presence: {
        Row: {
          is_online: boolean
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_online?: boolean
          last_seen_at?: string
          user_id: string
        }
        Update: {
          is_online?: boolean
          last_seen_at?: string
          user_id?: string
        }
        Relationships: []
      }
      morphcode_rounds: {
        Row: {
          completed_at: string | null
          created_at: string
          current_turn: string | null
          first_guesser: string
          guesses_a: number
          guesses_b: number
          id: string
          match_id: string
          round_number: number
          sequence_a: string[] | null
          sequence_a_locked: boolean
          sequence_b: string[] | null
          sequence_b_locked: boolean
          solved_by_a: boolean
          solved_by_b: boolean
          status: string
          symbol_pool: string[]
          time_used_a_ms: number
          time_used_b_ms: number
          turn_started_at: string | null
          winner_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          current_turn?: string | null
          first_guesser: string
          guesses_a?: number
          guesses_b?: number
          id?: string
          match_id: string
          round_number?: number
          sequence_a?: string[] | null
          sequence_a_locked?: boolean
          sequence_b?: string[] | null
          sequence_b_locked?: boolean
          solved_by_a?: boolean
          solved_by_b?: boolean
          status?: string
          symbol_pool?: string[]
          time_used_a_ms?: number
          time_used_b_ms?: number
          turn_started_at?: string | null
          winner_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          current_turn?: string | null
          first_guesser?: string
          guesses_a?: number
          guesses_b?: number
          id?: string
          match_id?: string
          round_number?: number
          sequence_a?: string[] | null
          sequence_a_locked?: boolean
          sequence_b?: string[] | null
          sequence_b_locked?: boolean
          solved_by_a?: boolean
          solved_by_b?: boolean
          status?: string
          symbol_pool?: string[]
          time_used_a_ms?: number
          time_used_b_ms?: number
          turn_started_at?: string | null
          winner_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "morphcode_rounds_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "morphcode_matches"
            referencedColumns: ["id"]
          },
        ]
      }
      morphcode_stats: {
        Row: {
          current_streak: number
          draws: number
          level: number
          losses: number
          updated_at: string
          user_id: string
          wins: number
          xp: number
        }
        ComputedFields: never
        Insert: {
          current_streak?: number
          draws?: number
          level?: number
          losses?: number
          updated_at?: string
          user_id: string
          wins?: number
          xp?: number
        }
        Update: {
          current_streak?: number
          draws?: number
          level?: number
          losses?: number
          updated_at?: string
          user_id?: string
          wins?: number
          xp?: number
        }
        Relationships: []
      }
      player_sessions: {
        Row: {
          completed: boolean | null
          completed_at: string | null
          hints_used: number | null
          id: string
          invalid_guesses: number | null
          moves: NonNullable<Json>
          puzzle_date: string
          session_id: string
          started_at: string
          user_id: string
          won: boolean | null
          word_length: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean | null
          completed_at?: string | null
          hints_used?: number | null
          id?: string
          invalid_guesses?: number | null
          moves?: NonNullable<Json>
          puzzle_date: string
          session_id: string
          started_at?: string
          user_id: string
          won?: boolean | null
          word_length: number
        }
        Update: {
          completed?: boolean | null
          completed_at?: string | null
          hints_used?: number | null
          id?: string
          invalid_guesses?: number | null
          moves?: NonNullable<Json>
          puzzle_date?: string
          session_id?: string
          started_at?: string
          user_id?: string
          won?: boolean | null
          word_length?: number
        }
        Relationships: []
      }
      prism_feedback: {
        Row: {
          created_at: string
          feedback_text: string
          id: string
          rating: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feedback_text: string
          id?: string
          rating?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          feedback_text?: string
          id?: string
          rating?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      rush_daily: {
        Row: {
          created_at: string
          date_local: string
          health_score: number | null
          id: string
          puzzle_number: number
          start_degree: number | null
          start_word: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_local: string
          health_score?: number | null
          id?: string
          puzzle_number: number
          start_degree?: number | null
          start_word: string
          status?: string
        }
        Update: {
          created_at?: string
          date_local?: string
          health_score?: number | null
          id?: string
          puzzle_number?: number
          start_degree?: number | null
          start_word?: string
          status?: string
        }
        Relationships: []
      }
      rush_runs: {
        Row: {
          created_at: string
          date_local: string
          finished_at: string | null
          hard_mode: boolean
          id: string
          initials: string | null
          invalid_count: number
          mode: string
          multiplier_max: number
          official_status: string
          score: number
          scout_used: boolean
          session_id: string
          started_at: string
          undo_used: boolean
          user_id: string
          words: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_local: string
          finished_at?: string | null
          hard_mode?: boolean
          id?: string
          initials?: string | null
          invalid_count?: number
          mode: string
          multiplier_max?: number
          official_status?: string
          score?: number
          scout_used?: boolean
          session_id: string
          started_at?: string
          undo_used?: boolean
          user_id: string
          words?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          date_local?: string
          finished_at?: string | null
          hard_mode?: boolean
          id?: string
          initials?: string | null
          invalid_count?: number
          mode?: string
          multiplier_max?: number
          official_status?: string
          score?: number
          scout_used?: boolean
          session_id?: string
          started_at?: string
          undo_used?: boolean
          user_id?: string
          words?: NonNullable<Json>
        }
        Relationships: []
      }
      security_alerts: {
        Row: {
          alert_type: string
          created_at: string | null
          details: Json | null
          id: string
          ip_address: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: string | null
          user_id?: string | null
        }
        Update: {
          alert_type?: string
          created_at?: string | null
          details?: Json | null
          id?: string
          ip_address?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      security_config_status: {
        Row: {
          id: string
          is_enabled: boolean
          last_checked_at: string
          notes: string | null
          setting_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_enabled?: boolean
          last_checked_at?: string
          notes?: string | null
          setting_name: string
          updated_at?: string
        }
        Update: {
          id?: string
          is_enabled?: boolean
          last_checked_at?: string
          notes?: string | null
          setting_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          avatar_path: string | null
          default_initials: string | null
          display_name: string | null
          friend_code: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          default_initials?: string | null
          display_name?: string | null
          friend_code?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          avatar_path?: string | null
          default_initials?: string | null
          display_name?: string | null
          friend_code?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_stats: {
        Row: {
          created_at: string
          id: string
          settings: NonNullable<Json>
          stats: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          settings?: NonNullable<Json>
          stats?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          settings?: NonNullable<Json>
          stats?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      word_feedback: {
        Row: {
          admin_notes: string | null
          created_at: string
          id: string
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string | null
          word: string
          word_length: number
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          id?: string
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          word: string
          word_length: number
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          id?: string
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          word?: string
          word_length?: number
        }
        Relationships: []
      }
    }
    Views: {
      arcade_daily_leaderboard: {
        Row: {
          completed_at: string | null
          date_local: string | null
          initials: string | null
          moves: number | null
          rank: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      rush_best_runs: {
        Row: {
          date_local: string | null
          finished_at: string | null
          hard_mode: boolean | null
          id: string | null
          initials: string | null
          invalid_count: number | null
          mode: string | null
          multiplier_max: number | null
          score: number | null
          session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      rush_daily_leaderboard: {
        Row: {
          date_local: string | null
          finished_at: string | null
          hard_mode: boolean | null
          initials: string | null
          mode: string | null
          multiplier_max: number | null
          rank: number | null
          score: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_arcade_completions: {
        Row: {
          avg_moves: number | null
          best_moves: number | null
          total_completions: number | null
          unique_completers: number | null
          worst_moves: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_chain_completions: {
        Row: {
          avg_moves_to_win: number | null
          best_moves: number | null
          total_completed: number | null
          total_won: number | null
          unique_completers: number | null
          unique_winners: number | null
          word_length: number | null
          worst_moves: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_grid_completions: {
        Row: {
          avg_moves: number | null
          avg_time_seconds: number | null
          best_moves: number | null
          total_completions: number | null
          unique_completers: number | null
          worst_moves: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_my_stats: {
        Row: {
          chain_avg_time_ms: number | null
          chain_best_moves: number | null
          chain_plays: number | null
          chain_wins: number | null
          grid_avg_time_ms: number | null
          grid_best_moves: number | null
          grid_plays: number | null
          grid_wins: number | null
          rush_avg_score: number | null
          rush_best_multiplier: number | null
          rush_best_score: number | null
          rush_plays: number | null
          rush_time_ms: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_overall_activity: {
        Row: {
          game: string | null
          sessions_completed: number | null
          sessions_started: number | null
          unique_users: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_rush_completions: {
        Row: {
          avg_max_multiplier: number | null
          avg_score: number | null
          best_multiplier: number | null
          hard_mode: boolean | null
          max_score: number | null
          mode: string | null
          total_completed: number | null
          total_runs: number | null
          unique_completers: number | null
          unique_players: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_user_engagement: {
        Row: {
          chain_days_played: number | null
          grid_days_played: number | null
          last_active_date: string | null
          rush_days_played: number | null
          total_days_played: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_user_stats_all: {
        Row: {
          chain_avg_time_ms: number | null
          chain_best_moves: number | null
          chain_plays: number | null
          chain_wins: number | null
          grid_avg_time_ms: number | null
          grid_best_moves: number | null
          grid_plays: number | null
          grid_wins: number | null
          rush_avg_score: number | null
          rush_best_multiplier: number | null
          rush_best_score: number | null
          rush_plays: number | null
          rush_time_ms: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_user_stats_chain: {
        Row: {
          avg_time_ms: number | null
          best_moves: number | null
          plays: number | null
          user_id: string | null
          wins: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_user_stats_grid: {
        Row: {
          avg_time_ms: number | null
          best_moves: number | null
          plays: number | null
          user_id: string | null
          wins: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      v_user_stats_rush: {
        Row: {
          avg_score: number | null
          best_multiplier: number | null
          best_score: number | null
          plays: number | null
          total_ms: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      check_rate_limit: {
        Args: {
          _endpoint: string
          _max_requests?: number
          _user_id: string
          _window_minutes?: number
        }
        Returns: boolean
      }
      expire_match: { Args: { p_match_id: string }; Returns: boolean }
      find_profile_by_friend_code: {
        Args: { p_code: string }
        Returns: {
          display_name: string
          user_id: string
        }[]
      }
      get_arcade_daily_leaderboard: {
        Args: { p_date: string; p_limit?: number }
        Returns: {
          completed_at: string
          initials: string
          moves: number
          rank: number
          user_id: string
        }[]
      }
      get_grid_daily_leaderboard: {
        Args: { p_date: string; p_limit?: number }
        Returns: {
          completed_at: string
          initials: string
          moves: number
          rank: number
          time_to_complete_ms: number
          user_id: string
          words_used: number
        }[]
      }
      get_rush_daily_leaderboard: {
        Args: { p_date: string; p_limit?: number; p_mode: string }
        Returns: {
          hard_mode: boolean
          initials: string
          multiplier_max: number
          rank: number
          score: number
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      join_clash_match: { Args: { p_match_id: string }; Returns: string }
      join_match: { Args: { p_match_id: string }; Returns: string }
      morph_count: {
        Args: { action: string; board: string; channel: string }
        Returns: undefined
      }
      morph_finish: {
        Args: { b: Json; board: string; played: string }
        Returns: number
      }
      morph_join: {
        Args: { p_invite?: string; p_name: string }
        Returns: string
      }
      morph_log: { Args: { p: Json }; Returns: undefined }
      morph_percentile: {
        Args: { p_board: string; p_day: string }
        Returns: number
      }
      morph_play_report: {
        Args: { p_days?: number; p_game?: string }
        Returns: Json
      }
      morph_play_summary: {
        Args: { p_from: string; p_scope: string; p_to: string }
        Returns: Json
      }
      morph_scores: {
        Args: { p_board: string; p_club: string }
        Returns: {
          hard: boolean
          mine: boolean
          nickname: string
          score: number
        }[]
      }
      morphcode_join_queue: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      recalculate_measured_category_usage: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "beta_tester"
      puzzle_status: "draft" | "preview" | "live" | "disabled" | "completed"
      puzzle_variant: "delta1" | "delta2" | "delta2_first"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "moderator", "user", "beta_tester"],
      puzzle_status: ["draft", "preview", "live", "disabled", "completed"],
      puzzle_variant: ["delta1", "delta2", "delta2_first"],
    },
  },
} as const
