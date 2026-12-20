export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type UserRole = 'individual' | 'organization' | 'super_admin';
export type AccountIntent = 'donor' | 'seeker' | 'both';
export type AccountStatus = 'active' | 'suspended';
export type DonorAvailability = 'available' | 'temporarily_unavailable' | 'hidden';
export type RequestUrgency = 'critical' | 'urgent' | 'standard';
export type BloodRequestStatus = 'active' | 'partially_fulfilled' | 'fulfilled' | 'cancelled' | 'expired';
export type ResponseStatus = 'interested' | 'accepted' | 'withdrawn' | 'completed';
export type OrganizationType = 'hospital' | 'licensed_blood_bank' | 'donation_organization';
export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type OrgDonationStatus =
  | 'accepting_walk_in'
  | 'appointment_required'
  | 'temporarily_not_accepting'
  | 'closed';
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type CampRegistrationStatus = 'registered' | 'cancelled' | 'attended' | 'donation_recorded';
export type DonationPathway = 'individual' | 'organization' | 'camp';
export type DonationVerificationStatus =
  | 'recipient_reported'
  | 'donor_reported'
  | 'both_confirmed'
  | 'organization_verified'
  | 'disputed'
  | 'admin_reviewed';

export interface Database {
  public: {
    Tables: {
      locations: {
        Row: {
          id: string;
          state: string;
          district: string;
          city: string;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          state: string;
          district: string;
          city: string;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          state?: string;
          district?: string;
          city?: string;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          display_name: string;
          email: string;
          phone: string | null;
          date_of_birth: string | null;
          state: string;
          district: string;
          city: string;
          locality: string | null;
          role: UserRole;
          account_intent: AccountIntent;
          profile_completed: boolean;
          account_status: AccountStatus;
          terms_accepted_at: string | null;
          privacy_accepted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          display_name: string;
          email: string;
          phone?: string | null;
          date_of_birth?: string | null;
          state?: string;
          district?: string;
          city?: string;
          locality?: string | null;
          role?: UserRole;
          account_intent?: AccountIntent;
          profile_completed?: boolean;
          account_status?: AccountStatus;
          terms_accepted_at?: string | null;
          privacy_accepted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          full_name?: string;
          display_name?: string;
          email?: string;
          phone?: string | null;
          date_of_birth?: string | null;
          state?: string;
          district?: string;
          city?: string;
          locality?: string | null;
          role?: UserRole;
          account_intent?: AccountIntent;
          profile_completed?: boolean;
          account_status?: AccountStatus;
          terms_accepted_at?: string | null;
          privacy_accepted_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      donor_profiles: {
        Row: {
          id: string;
          user_id: string;
          display_name: string;
          blood_group: BloodGroup;
          state: string;
          district: string;
          city: string;
          locality: string | null;
          last_donation_date: string | null;
          availability: DonorAvailability;
          public_listing_consent: boolean;
          contact_sharing_consent: boolean;
          show_contribution_count: boolean;
          show_donation_history: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          display_name: string;
          blood_group: BloodGroup;
          state?: string;
          district: string;
          city: string;
          locality?: string | null;
          last_donation_date?: string | null;
          availability?: DonorAvailability;
          public_listing_consent?: boolean;
          contact_sharing_consent?: boolean;
          show_contribution_count?: boolean;
          show_donation_history?: boolean;
        };
        Update: {
          display_name?: string;
          blood_group?: BloodGroup;
          state?: string;
          district?: string;
          city?: string;
          locality?: string | null;
          last_donation_date?: string | null;
          availability?: DonorAvailability;
          public_listing_consent?: boolean;
          contact_sharing_consent?: boolean;
          show_contribution_count?: boolean;
          show_donation_history?: boolean;
        };
        Relationships: [];
      };
      blood_requests: {
        Row: {
          id: string;
          requester_id: string;
          blood_group: BloodGroup;
          units_required: number;
          units_fulfilled: number;
          patient_reference: string | null;
          relationship_to_patient: 'self' | 'family' | 'friend' | 'other';
          hospital_name: string;
          hospital_address: string;
          landmark: string | null;
          postal_code: string | null;
          state: string;
          district: string;
          city: string;
          required_by: string;
          urgency: RequestUrgency;
          contact_number: string;
          additional_info: string | null;
          status: BloodRequestStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          requester_id: string;
          blood_group: BloodGroup;
          units_required: number;
          units_fulfilled?: number;
          patient_reference?: string | null;
          relationship_to_patient?: 'self' | 'family' | 'friend' | 'other';
          hospital_name: string;
          hospital_address: string;
          landmark?: string | null;
          postal_code?: string | null;
          state?: string;
          district: string;
          city: string;
          required_by: string;
          urgency?: RequestUrgency;
          contact_number: string;
          additional_info?: string | null;
          status?: BloodRequestStatus;
        };
        Update: {
          blood_group?: BloodGroup;
          units_required?: number;
          units_fulfilled?: number;
          patient_reference?: string | null;
          relationship_to_patient?: 'self' | 'family' | 'friend' | 'other';
          hospital_name?: string;
          hospital_address?: string;
          landmark?: string | null;
          postal_code?: string | null;
          state?: string;
          district?: string;
          city?: string;
          required_by?: string;
          urgency?: RequestUrgency;
          contact_number?: string;
          additional_info?: string | null;
          status?: BloodRequestStatus;
        };
        Relationships: [];
      };
      request_responses: {
        Row: {
          id: string;
          request_id: string;
          donor_user_id: string;
          status: ResponseStatus;
          message: string | null;
          share_contact_consent: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          request_id: string;
          donor_user_id: string;
          status?: ResponseStatus;
          message?: string | null;
          share_contact_consent?: boolean;
        };
        Update: {
          status?: ResponseStatus;
          message?: string | null;
          share_contact_consent?: boolean;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          owner_user_id: string;
          name: string;
          organization_type: OrganizationType;
          official_email: string;
          official_phone: string;
          authorized_rep_name: string;
          state: string;
          district: string;
          city: string;
          address: string;
          landmark: string | null;
          postal_code: string | null;
          website: string | null;
          registration_number: string;
          license_number: string | null;
          verification_document_paths: string[];
          verification_status: VerificationStatus;
          verification_notes: string | null;
          verified_by: string | null;
          verified_at: string | null;
          latitude: number | null;
          longitude: number | null;
          map_place_id: string | null;
          accepting_voluntary_donors: boolean;
          donation_status: OrgDonationStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          name: string;
          organization_type: OrganizationType;
          official_email: string;
          official_phone: string;
          authorized_rep_name: string;
          state?: string;
          district: string;
          city: string;
          address: string;
          landmark?: string | null;
          postal_code?: string | null;
          website?: string | null;
          registration_number: string;
          license_number?: string | null;
          verification_document_paths?: string[];
          verification_status?: VerificationStatus;
          latitude?: number | null;
          longitude?: number | null;
          map_place_id?: string | null;
          accepting_voluntary_donors?: boolean;
          donation_status?: OrgDonationStatus;
        };
        Update: {
          name?: string;
          organization_type?: OrganizationType;
          official_email?: string;
          official_phone?: string;
          authorized_rep_name?: string;
          state?: string;
          district?: string;
          city?: string;
          address?: string;
          landmark?: string | null;
          postal_code?: string | null;
          website?: string | null;
          registration_number?: string;
          license_number?: string | null;
          verification_document_paths?: string[];
          verification_status?: VerificationStatus;
          verification_notes?: string | null;
          verified_by?: string | null;
          verified_at?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          map_place_id?: string | null;
          accepting_voluntary_donors?: boolean;
          donation_status?: OrgDonationStatus;
        };
        Relationships: [];
      };
      donation_centers: {
        Row: {
          id: string;
          organization_id: string;
          walk_in_allowed: boolean;
          appointment_required: boolean;
          available_days: string[];
          opening_hours: string | null;
          contact_instructions: string | null;
          facility_address: string | null;
          donation_instructions: string | null;
          phone_public_authorized: boolean;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          walk_in_allowed?: boolean;
          appointment_required?: boolean;
          available_days?: string[];
          opening_hours?: string | null;
          contact_instructions?: string | null;
          facility_address?: string | null;
          donation_instructions?: string | null;
          phone_public_authorized?: boolean;
        };
        Update: {
          walk_in_allowed?: boolean;
          appointment_required?: boolean;
          available_days?: string[];
          opening_hours?: string | null;
          contact_instructions?: string | null;
          facility_address?: string | null;
          donation_instructions?: string | null;
          phone_public_authorized?: boolean;
        };
        Relationships: [];
      };
      organization_requests: {
        Row: {
          id: string;
          organization_id: string;
          blood_group: BloodGroup;
          units_required: number;
          units_fulfilled: number;
          facility_name: string;
          state: string;
          district: string;
          city: string;
          required_date: string;
          urgency: RequestUrgency;
          contact_instructions: string;
          status: 'active' | 'partially_fulfilled' | 'fulfilled' | 'cancelled';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          blood_group: BloodGroup;
          units_required: number;
          units_fulfilled?: number;
          facility_name: string;
          state?: string;
          district: string;
          city: string;
          required_date: string;
          urgency?: RequestUrgency;
          contact_instructions: string;
          status?: 'active' | 'partially_fulfilled' | 'fulfilled' | 'cancelled';
        };
        Update: {
          blood_group?: BloodGroup;
          units_required?: number;
          units_fulfilled?: number;
          facility_name?: string;
          state?: string;
          district?: string;
          city?: string;
          required_date?: string;
          urgency?: RequestUrgency;
          contact_instructions?: string;
          status?: 'active' | 'partially_fulfilled' | 'fulfilled' | 'cancelled';
        };
        Relationships: [];
      };
      organization_appointments: {
        Row: {
          id: string;
          organization_id: string;
          donor_user_id: string;
          preferred_date: string;
          preferred_slot: string | null;
          visit_type: 'walk_in' | 'appointment';
          notes: string | null;
          status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          donor_user_id: string;
          preferred_date: string;
          preferred_slot?: string | null;
          visit_type?: 'walk_in' | 'appointment';
          notes?: string | null;
          status?: 'pending' | 'confirmed' | 'completed' | 'cancelled';
        };
        Update: {
          preferred_date?: string;
          preferred_slot?: string | null;
          visit_type?: 'walk_in' | 'appointment';
          notes?: string | null;
          status?: 'pending' | 'confirmed' | 'completed' | 'cancelled';
        };
        Relationships: [];
      };
      donation_camps: {
        Row: {
          id: string;
          organization_id: string;
          event_name: string;
          event_date: string;
          start_time: string;
          end_time: string;
          venue: string;
          state: string;
          district: string;
          city: string;
          address: string;
          description: string;
          registration_requirements: string | null;
          contact_info: string;
          max_slots: number | null;
          registration_deadline: string | null;
          landmark: string | null;
          postal_code: string | null;
          status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          event_name: string;
          event_date: string;
          start_time: string;
          end_time: string;
          venue: string;
          state?: string;
          district: string;
          city: string;
          address: string;
          description: string;
          registration_requirements?: string | null;
          contact_info: string;
          max_slots?: number | null;
          registration_deadline?: string | null;
          landmark?: string | null;
          postal_code?: string | null;
          status?: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
        };
        Update: {
          event_name?: string;
          event_date?: string;
          start_time?: string;
          end_time?: string;
          venue?: string;
          state?: string;
          district?: string;
          city?: string;
          address?: string;
          description?: string;
          registration_requirements?: string | null;
          contact_info?: string;
          max_slots?: number | null;
          registration_deadline?: string | null;
          landmark?: string | null;
          postal_code?: string | null;
          status?: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
        };
        Relationships: [];
      };
      camp_registrations: {
        Row: {
          id: string;
          camp_id: string;
          user_id: string;
          status: 'registered' | 'cancelled' | 'attended' | 'donation_recorded';
          notes: string | null;
          registered_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          camp_id: string;
          user_id: string;
          status?: 'registered' | 'cancelled' | 'attended' | 'donation_recorded';
          notes?: string | null;
        };
        Update: {
          status?: 'registered' | 'cancelled' | 'attended' | 'donation_recorded';
          notes?: string | null;
        };
        Relationships: [];
      };
      donations: {
        Row: {
          id: string;
          donor_user_id: string;
          pathway: 'individual' | 'organization' | 'camp';
          request_id: string | null;
          organization_id: string | null;
          camp_id: string | null;
          recipient_user_id: string | null;
          blood_group: BloodGroup;
          units: number;
          donation_date: string;
          facility_name: string | null;
          verification_status: DonationVerificationStatus;
          thank_you_message: string | null;
          thank_you_sent_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          donor_user_id: string;
          pathway: 'individual' | 'organization' | 'camp';
          request_id?: string | null;
          organization_id?: string | null;
          camp_id?: string | null;
          recipient_user_id?: string | null;
          blood_group: BloodGroup;
          units?: number;
          donation_date?: string;
          facility_name?: string | null;
          verification_status?: DonationVerificationStatus;
          thank_you_message?: string | null;
          thank_you_sent_at?: string | null;
        };
        Update: {
          verification_status?: DonationVerificationStatus;
          thank_you_message?: string | null;
          thank_you_sent_at?: string | null;
        };
        Relationships: [];
      };
      donation_confirmations: {
        Row: {
          id: string;
          donation_id: string;
          actor_user_id: string;
          actor_role: 'recipient' | 'donor' | 'organization' | 'admin';
          confirmation_type: 'confirmed' | 'disputed' | 'verified' | 'admin_resolved';
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          donation_id: string;
          actor_user_id: string;
          actor_role: 'recipient' | 'donor' | 'organization' | 'admin';
          confirmation_type: 'confirmed' | 'disputed' | 'verified' | 'admin_resolved';
          notes?: string | null;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      donation_history: {
        Row: {
          id: string;
          donation_id: string;
          donor_user_id: string;
          contribution_type: 'individual' | 'hospital' | 'camp';
          donation_date: string;
          verification_status: string;
          is_verified_by_org: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          donation_id: string;
          donor_user_id: string;
          contribution_type: 'individual' | 'hospital' | 'camp';
          donation_date: string;
          verification_status: string;
          is_verified_by_org?: boolean;
        };
        Update: {
          verification_status?: string;
          is_verified_by_org?: boolean;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          link_url: string | null;
          is_read: boolean;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          link_url?: string | null;
          is_read?: boolean;
          metadata?: Json;
        };
        Update: {
          is_read?: boolean;
        };
        Relationships: [];
      };
      user_reports: {
        Row: {
          id: string;
          reporter_user_id: string;
          target_type: 'user' | 'donor' | 'request' | 'organization' | 'donation' | 'camp';
          target_id: string;
          reason: string;
          details: string | null;
          status: 'open' | 'under_review' | 'resolved' | 'dismissed';
          admin_notes: string | null;
          resolved_by: string | null;
          resolved_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          reporter_user_id: string;
          target_type: 'user' | 'donor' | 'request' | 'organization' | 'donation' | 'camp';
          target_id: string;
          reason: string;
          details?: string | null;
        };
        Update: {
          status?: 'open' | 'under_review' | 'resolved' | 'dismissed';
          admin_notes?: string | null;
          resolved_by?: string | null;
          resolved_at?: string | null;
        };
        Relationships: [];
      };
      contact_access_logs: {
        Row: {
          id: string;
          viewer_user_id: string;
          target_user_id: string;
          context_type: 'donor_profile' | 'blood_request' | 'request_response' | 'organization_appointment';
          context_id: string;
          channel: 'phone' | 'whatsapp';
          created_at: string;
        };
        Insert: {
          id?: string;
          viewer_user_id: string;
          target_user_id: string;
          context_type: 'donor_profile' | 'blood_request' | 'request_response' | 'organization_appointment';
          context_id: string;
          channel: 'phone' | 'whatsapp';
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          admin_user_id: string;
          action: string;
          target_type: string;
          target_id: string | null;
          details: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id: string;
          action: string;
          target_type: string;
          target_id?: string | null;
          details?: Json;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      rate_limit_buckets: {
        Row: {
          bucket_key: string;
          window_start: string;
          hit_count: number;
        };
        Insert: {
          bucket_key: string;
          window_start?: string;
          hit_count?: number;
        };
        Update: {
          window_start?: string;
          hit_count?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      search_public_donors: {
        Args: {
          p_blood_group?: string | null;
          p_state?: string | null;
          p_district?: string | null;
          p_city?: string | null;
          p_availability?: string | null;
        };
        Returns: {
          donor_id: string;
          display_name: string;
          blood_group: BloodGroup;
          state: string;
          district: string;
          city: string;
          availability: DonorAvailability;
          show_contribution_count: boolean;
          recorded_donations_count: number | null;
          contact_sharing_consent: boolean;
        }[];
      };
      get_public_donor_profile: {
        Args: { p_donor_id: string };
        Returns: {
          donor_id: string;
          display_name: string;
          blood_group: BloodGroup;
          state: string;
          district: string;
          city: string;
          availability: DonorAvailability;
          show_contribution_count: boolean;
          show_donation_history: boolean;
          recorded_donations_count: number | null;
          contact_sharing_consent: boolean;
          history: Json;
        }[];
      };
      list_public_blood_requests: {
        Args: {
          p_blood_group?: string | null;
          p_state?: string | null;
          p_district?: string | null;
          p_city?: string | null;
        };
        Returns: {
          id: string;
          blood_group: BloodGroup;
          units_required: number;
          units_fulfilled: number;
          hospital_name: string;
          hospital_address: string;
          landmark: string | null;
          postal_code: string | null;
          state: string;
          district: string;
          city: string;
          required_by: string;
          urgency: RequestUrgency;
          additional_info: string | null;
          status: BloodRequestStatus;
          created_at: string;
          responses_count: number;
        }[];
      };
      get_public_blood_request: {
        Args: { p_request_id: string };
        Returns: {
          id: string;
          blood_group: BloodGroup;
          units_required: number;
          units_fulfilled: number;
          relationship_to_patient: string;
          hospital_name: string;
          hospital_address: string;
          landmark: string | null;
          postal_code: string | null;
          state: string;
          district: string;
          city: string;
          required_by: string;
          urgency: RequestUrgency;
          additional_info: string | null;
          status: BloodRequestStatus;
          created_at: string;
          responses_count: number;
        }[];
      };
      list_public_organizations: {
        Args: {
          p_state?: string | null;
          p_district?: string | null;
          p_city?: string | null;
          p_only_accepting?: boolean;
          p_org_type?: string | null;
        };
        Returns: {
          id: string;
          name: string;
          organization_type: OrganizationType;
          verification_status: VerificationStatus;
          state: string;
          district: string;
          city: string;
          address: string;
          landmark: string | null;
          postal_code: string | null;
          website: string | null;
          official_phone: string | null;
          accepting_voluntary_donors: boolean;
          donation_status: OrgDonationStatus;
          walk_in_allowed: boolean;
          appointment_required: boolean;
          available_days: string[];
          opening_hours: string | null;
          contact_instructions: string | null;
          donation_instructions: string | null;
          facility_address: string | null;
          active_requirements_count: number;
        }[];
      };
      get_public_organization: {
        Args: { p_org_id: string };
        Returns: {
          id: string;
          name: string;
          organization_type: OrganizationType;
          verification_status: VerificationStatus;
          state: string;
          district: string;
          city: string;
          address: string;
          landmark: string | null;
          postal_code: string | null;
          website: string | null;
          official_phone: string | null;
          accepting_voluntary_donors: boolean;
          donation_status: OrgDonationStatus;
          walk_in_allowed: boolean;
          appointment_required: boolean;
          available_days: string[];
          opening_hours: string | null;
          contact_instructions: string | null;
          donation_instructions: string | null;
          facility_address: string | null;
        }[];
      };
      list_public_camps: {
        Args: {
          p_state?: string | null;
          p_district?: string | null;
          p_from_date?: string | null;
          p_city?: string | null;
        };
        Returns: {
          id: string;
          organization_id: string;
          organization_name: string;
          organization_type: OrganizationType;
          event_name: string;
          event_date: string;
          start_time: string;
          end_time: string;
          venue: string;
          state: string;
          district: string;
          city: string;
          address: string;
          landmark: string | null;
          postal_code: string | null;
          description: string;
          registration_requirements: string | null;
          contact_info: string;
          max_slots: number | null;
          registered_count: number;
          registration_deadline: string | null;
          status: string;
        }[];
      };
      get_public_camp: {
        Args: { p_camp_id: string };
        Returns: {
          id: string;
          organization_id: string;
          organization_name: string;
          organization_type: OrganizationType;
          event_name: string;
          event_date: string;
          start_time: string;
          end_time: string;
          venue: string;
          state: string;
          district: string;
          city: string;
          address: string;
          landmark: string | null;
          postal_code: string | null;
          description: string;
          registration_requirements: string | null;
          contact_info: string;
          max_slots: number | null;
          registered_count: number;
          registration_deadline: string | null;
          status: string;
        }[];
      };
      list_public_org_requirements: {
        Args: {
          p_state?: string | null;
          p_district?: string | null;
          p_blood_group?: string | null;
          p_city?: string | null;
        };
        Returns: {
          id: string;
          organization_id: string;
          organization_name: string;
          organization_type: OrganizationType;
          blood_group: BloodGroup;
          units_required: number;
          units_fulfilled: number;
          facility_name: string;
          state: string;
          district: string;
          city: string;
          required_date: string;
          urgency: RequestUrgency;
          contact_instructions: string;
          status: BloodRequestStatus;
          created_at: string;
        }[];
      };
      lookup_donor_for_verified_org: {
        Args: { p_organization_id: string; p_query: string };
        Returns: {
          user_id: string;
          display_name: string;
          blood_group: string | null;
          city: string | null;
          district: string | null;
        }[];
      };
      get_my_org_appointments: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          organization_id: string;
          organization_name: string;
          organization_type: OrganizationType;
          organization_city: string;
          organization_district: string;
          preferred_date: string;
          preferred_slot: string | null;
          visit_type: 'walk_in' | 'appointment';
          status: AppointmentStatus;
          notes: string | null;
          created_at: string;
        }[];
      };
      get_my_camp_registrations: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          camp_id: string;
          status: CampRegistrationStatus;
          notes: string | null;
          registered_at: string;
          event_name: string;
          event_date: string;
          start_time: string;
          end_time: string;
          venue: string;
          district: string;
          city: string;
          address: string;
          organization_name: string;
          organization_type: OrganizationType;
        }[];
      };
      get_my_donations_enriched: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          donor_user_id: string;
          pathway: DonationPathway;
          request_id: string | null;
          organization_id: string | null;
          camp_id: string | null;
          blood_group: BloodGroup;
          units: number;
          donation_date: string;
          facility_name: string | null;
          verification_status: DonationVerificationStatus;
          thank_you_message: string | null;
          thank_you_sent_at: string | null;
          organization_name: string | null;
          camp_event_name: string | null;
          created_at: string;
        }[];
      };
      get_requester_responses_enriched: {
        Args: { p_request_id?: string | null };
        Returns: {
          response_id: string;
          request_id: string;
          donor_user_id: string;
          status: ResponseStatus;
          message: string | null;
          share_contact_consent: boolean;
          created_at: string;
          donor_display_name: string;
          donor_blood_group: BloodGroup | null;
          donor_city: string;
          donor_district: string;
        }[];
      };
      get_org_appointments_enriched: {
        Args: { p_organization_id: string };
        Returns: {
          id: string;
          organization_id: string;
          donor_user_id: string;
          preferred_date: string;
          preferred_slot: string | null;
          visit_type: 'walk_in' | 'appointment';
          status: AppointmentStatus;
          notes: string | null;
          created_at: string;
          donor_display_name: string;
          donor_blood_group: BloodGroup | null;
          donor_city: string;
        }[];
      };
      get_org_camp_registrations_enriched: {
        Args: { p_organization_id: string };
        Returns: {
          id: string;
          camp_id: string;
          user_id: string;
          status: CampRegistrationStatus;
          notes: string | null;
          registered_at: string;
          event_name: string;
          donor_display_name: string;
          donor_blood_group: BloodGroup | null;
          donor_city: string;
        }[];
      };
      get_org_donations_enriched: {
        Args: { p_organization_id: string };
        Returns: {
          id: string;
          donor_user_id: string;
          pathway: DonationPathway;
          organization_id: string | null;
          camp_id: string | null;
          blood_group: BloodGroup;
          units: number;
          donation_date: string;
          facility_name: string | null;
          verification_status: DonationVerificationStatus;
          donor_display_name: string;
          camp_event_name: string | null;
          created_at: string;
        }[];
      };
      register_for_camp_atomic: {
        Args: {
          p_camp_id: string;
          p_action?: string;
          p_notes?: string | null;
        };
        Returns: string;
      };
      deactivate_own_account: {
        Args: Record<string, never>;
        Returns: undefined;
      };
      consume_rate_limit: {
        Args: {
          p_key: string;
          p_limit: number;
          p_window_seconds: number;
        };
        Returns: boolean;
      };
      reveal_authorized_contact: {
        Args: {
          p_context_type: string;
          p_context_id: string;
          p_channel: string;
        };
        Returns: {
          phone: string;
          display_name: string;
        }[];
      };
      record_donation_event: {
        Args: {
          p_action: string;
          p_donation_id?: string | null;
          p_request_id?: string | null;
          p_donor_user_id?: string | null;
          p_organization_id?: string | null;
          p_camp_id?: string | null;
          p_units?: number;
          p_donation_date?: string;
          p_thank_you_message?: string | null;
          p_notes?: string | null;
          p_resolved_status?: string | null;
          p_blood_group?: string | null;
          p_appointment_id?: string | null;
        };
        Returns: string;
      };
    };
  };
}
