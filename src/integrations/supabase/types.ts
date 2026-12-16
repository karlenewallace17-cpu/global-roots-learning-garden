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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      competencies: {
        Row: {
          brightstep_1: string
          brightstep_2: string
          brightstep_3: string
          brightstep_4: string
          brightstep_5: string
          created_at: string
          created_by: string | null
          differentiation: string
          domain_number: number
          id: string
          identifier: string
          investigation_number: number
          level_id: string
          observable_objective: string
          review_note: string | null
          status: Database["public"]["Enums"]["competency_status"]
          suggested_activities: string
          updated_at: string
          updated_by: string | null
          vocabulary_primary: string
          vocabulary_primary_label: string
          vocabulary_secondary: string
          vocabulary_secondary_label: string
          week_number: number
        }
        ComputedFields: never
        Insert: {
          brightstep_1: string
          brightstep_2: string
          brightstep_3: string
          brightstep_4: string
          brightstep_5: string
          created_at?: string
          created_by?: string | null
          differentiation: string
          domain_number: number
          id?: string
          identifier: string
          investigation_number: number
          level_id: string
          observable_objective: string
          review_note?: string | null
          status?: Database["public"]["Enums"]["competency_status"]
          suggested_activities: string
          updated_at?: string
          updated_by?: string | null
          vocabulary_primary: string
          vocabulary_primary_label: string
          vocabulary_secondary: string
          vocabulary_secondary_label: string
          week_number: number
        }
        Update: {
          brightstep_1?: string
          brightstep_2?: string
          brightstep_3?: string
          brightstep_4?: string
          brightstep_5?: string
          created_at?: string
          created_by?: string | null
          differentiation?: string
          domain_number?: number
          id?: string
          identifier?: string
          investigation_number?: number
          level_id?: string
          observable_objective?: string
          review_note?: string | null
          status?: Database["public"]["Enums"]["competency_status"]
          suggested_activities?: string
          updated_at?: string
          updated_by?: string | null
          vocabulary_primary?: string
          vocabulary_primary_label?: string
          vocabulary_secondary?: string
          vocabulary_secondary_label?: string
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "competencies_domain_number_fkey"
            columns: ["domain_number"]
            isOneToOne: false
            referencedRelation: "learning_domains"
            referencedColumns: ["number"]
          },
          {
            foreignKeyName: "competencies_investigation_number_fkey"
            columns: ["investigation_number"]
            isOneToOne: false
            referencedRelation: "investigations"
            referencedColumns: ["number"]
          },
          {
            foreignKeyName: "competencies_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competencies_week_number_fkey"
            columns: ["week_number"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["number"]
          },
        ]
      }
      competency_kelo_mappings: {
        Row: {
          activity_reference: string
          activity_title: string | null
          activity_url: string | null
          competency_id: string
          created_at: string
          id: string
          notes: string | null
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          activity_reference: string
          activity_title?: string | null
          activity_url?: string | null
          competency_id: string
          created_at?: string
          id?: string
          notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          activity_reference?: string
          activity_title?: string | null
          activity_url?: string | null
          competency_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competency_kelo_mappings_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
        ]
      }
      competency_standards: {
        Row: {
          competency_id: string
          created_at: string
          description: string | null
          framework: string
          id: string
          reference_code: string
          source_url: string | null
          verification_note: string | null
          verification_status: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          competency_id: string
          created_at?: string
          description?: string | null
          framework: string
          id?: string
          reference_code: string
          source_url?: string | null
          verification_note?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          competency_id?: string
          created_at?: string
          description?: string | null
          framework?: string
          id?: string
          reference_code?: string
          source_url?: string | null
          verification_note?: string | null
          verification_status?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competency_standards_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
        ]
      }
      competency_status_history: {
        Row: {
          changed_by: string | null
          competency_id: string
          created_at: string
          from_status: Database["public"]["Enums"]["competency_status"] | null
          id: string
          note: string | null
          to_status: Database["public"]["Enums"]["competency_status"]
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          competency_id: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["competency_status"] | null
          id?: string
          note?: string | null
          to_status: Database["public"]["Enums"]["competency_status"]
        }
        Update: {
          changed_by?: string | null
          competency_id?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["competency_status"] | null
          id?: string
          note?: string | null
          to_status?: Database["public"]["Enums"]["competency_status"]
        }
        Relationships: [
          {
            foreignKeyName: "competency_status_history_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
        ]
      }
      competency_week_mappings: {
        Row: {
          competency_id: string
          created_at: string
          created_by: string | null
          id: string
          investigation_number: number
          mapping_type: string
          note: string | null
          week_number: number
        }
        ComputedFields: never
        Insert: {
          competency_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          investigation_number: number
          mapping_type?: string
          note?: string | null
          week_number: number
        }
        Update: {
          competency_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          investigation_number?: number
          mapping_type?: string
          note?: string | null
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "competency_week_mappings_competency_id_fkey"
            columns: ["competency_id"]
            isOneToOne: false
            referencedRelation: "competencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competency_week_mappings_investigation_number_fkey"
            columns: ["investigation_number"]
            isOneToOne: false
            referencedRelation: "investigations"
            referencedColumns: ["number"]
          },
          {
            foreignKeyName: "competency_week_mappings_week_number_fkey"
            columns: ["week_number"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["number"]
          },
        ]
      }
      content_items: {
        Row: {
          body: string | null
          content_type: string
          created_at: string
          created_by: string | null
          domain_number: number | null
          id: string
          investigation_number: number | null
          level_id: string
          review_note: string | null
          status: Database["public"]["Enums"]["content_status"]
          summary: string | null
          title: string
          updated_at: string
          updated_by: string | null
          week_number: number
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          content_type?: string
          created_at?: string
          created_by?: string | null
          domain_number?: number | null
          id?: string
          investigation_number?: number | null
          level_id: string
          review_note?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          week_number: number
        }
        Update: {
          body?: string | null
          content_type?: string
          created_at?: string
          created_by?: string | null
          domain_number?: number | null
          id?: string
          investigation_number?: number | null
          level_id?: string
          review_note?: string | null
          status?: Database["public"]["Enums"]["content_status"]
          summary?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          week_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "content_items_domain_number_fkey"
            columns: ["domain_number"]
            isOneToOne: false
            referencedRelation: "learning_domains"
            referencedColumns: ["number"]
          },
          {
            foreignKeyName: "content_items_investigation_number_fkey"
            columns: ["investigation_number"]
            isOneToOne: false
            referencedRelation: "investigations"
            referencedColumns: ["number"]
          },
          {
            foreignKeyName: "content_items_level_id_fkey"
            columns: ["level_id"]
            isOneToOne: false
            referencedRelation: "levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_week_number_fkey"
            columns: ["week_number"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["number"]
          },
        ]
      }
      content_status_history: {
        Row: {
          changed_by: string | null
          content_item_id: string
          created_at: string
          from_status: Database["public"]["Enums"]["content_status"] | null
          id: string
          note: string | null
          to_status: Database["public"]["Enums"]["content_status"]
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          content_item_id: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["content_status"] | null
          id?: string
          note?: string | null
          to_status: Database["public"]["Enums"]["content_status"]
        }
        Update: {
          changed_by?: string | null
          content_item_id?: string
          created_at?: string
          from_status?: Database["public"]["Enums"]["content_status"] | null
          id?: string
          note?: string | null
          to_status?: Database["public"]["Enums"]["content_status"]
        }
        Relationships: [
          {
            foreignKeyName: "content_status_history_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      integration_targets: {
        Row: {
          id: string
          name: string
          notes: string | null
          status: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          notes?: string | null
          status?: string
          website?: string | null
        }
        Update: {
          id?: string
          name?: string
          notes?: string | null
          status?: string
          website?: string | null
        }
        Relationships: []
      }
      investigations: {
        Row: {
          description: string | null
          end_week: number
          number: number
          start_week: number
          term_number: number
          title: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          end_week: number
          number: number
          start_week: number
          term_number: number
          title?: string | null
        }
        Update: {
          description?: string | null
          end_week?: number
          number?: number
          start_week?: number
          term_number?: number
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "investigations_end_week_fkey"
            columns: ["end_week"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["number"]
          },
          {
            foreignKeyName: "investigations_start_week_fkey"
            columns: ["start_week"]
            isOneToOne: false
            referencedRelation: "weeks"
            referencedColumns: ["number"]
          },
          {
            foreignKeyName: "investigations_term_number_fkey"
            columns: ["term_number"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["number"]
          },
        ]
      }
      learning_domains: {
        Row: {
          description: string | null
          name: string | null
          number: number
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          name?: string | null
          number: number
        }
        Update: {
          description?: string | null
          name?: string | null
          number?: number
        }
        Relationships: []
      }
      levels: {
        Row: {
          age_range: string
          code: string
          expected_competency_count: number
          id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          age_range: string
          code: string
          expected_competency_count: number
          id?: string
          name: string
          sort_order: number
        }
        Update: {
          age_range?: string
          code?: string
          expected_competency_count?: number
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      terms: {
        Row: {
          name: string
          number: number
        }
        ComputedFields: never
        Insert: {
          name: string
          number: number
        }
        Update: {
          name?: string
          number?: number
        }
        Relationships: []
      }
      schools: {
        Row: {
          active: boolean
          contact_email: string | null
          created_at: string
          expires_on: string
          id: string
          invite_code: string
          name: string
          notes: string | null
          seat_limit: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          contact_email?: string | null
          created_at?: string
          expires_on: string
          id?: string
          invite_code: string
          name: string
          notes?: string | null
          seat_limit?: number
        }
        Update: {
          active?: boolean
          contact_email?: string | null
          created_at?: string
          expires_on?: string
          id?: string
          invite_code?: string
          name?: string
          notes?: string | null
          seat_limit?: number
        }
        Relationships: []
      }
      school_members: {
        Row: {
          is_school_admin: boolean
          joined_at: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_school_admin?: boolean
          joined_at?: string
          school_id: string
          user_id: string
        }
        Update: {
          is_school_admin?: boolean
          joined_at?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weeks: {
        Row: {
          number: number
          term_number: number
        }
        ComputedFields: never
        Insert: {
          number: number
          term_number: number
        }
        Update: {
          number?: number
          term_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "weeks_term_number_fkey"
            columns: ["term_number"]
            isOneToOne: false
            referencedRelation: "terms"
            referencedColumns: ["number"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_competencies: { Args: { payload: Json }; Returns: number }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      can_view: { Args: { _user_id: string }; Returns: boolean }
      redeem_school_code: { Args: { _code: string }; Returns: string }
      remove_school_member: { Args: { _school_id: string; _user_id: string }; Returns: undefined }
      school_is_current: { Args: { _school_id: string }; Returns: boolean }
      school_roster: {
        Args: { _school_id: string }
        Returns: {
          display_name: string | null
          email: string | null
          is_school_admin: boolean
          joined_at: string
          user_id: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "editor" | "reviewer" | "teacher"
      competency_status:
        | "draft"
        | "in_review"
        | "changes_requested"
        | "approved"
        | "published"
      content_status:
        | "draft"
        | "in_review"
        | "changes_requested"
        | "approved"
        | "archived"
      verification_status: "unverified" | "verified"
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
      app_role: ["admin", "editor", "reviewer", "teacher"],
      competency_status: [
        "draft",
        "in_review",
        "changes_requested",
        "approved",
        "published",
      ],
      content_status: [
        "draft",
        "in_review",
        "changes_requested",
        "approved",
        "archived",
      ],
      verification_status: ["unverified", "verified"],
    },
  },
} as const
