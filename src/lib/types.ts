export type MeetingStatus = 'draft' | 'open' | 'closed' | 'cancelled';

export interface Health {
  status: string;
  database: string;
}

export interface Member {
  id: number;
  name: string;
  email: string;
  is_active: boolean;
  created_at: string;
}

export interface Meeting {
  id: number;
  title: string;
  status: MeetingStatus;
  scheduled_at: string;
  voting_deadline: string;
  winner_nomination_id: number | null;
  created_at: string;
}

export interface Nomination {
  id: number;
  meeting_id: number;
  title: string;
  year: number;
  director: string | null;
  duration_min: number;
  description: string | null;
  proposed_by: number;
  created_at: string;
  votes_count: number;
}

export interface Standing {
  nomination_id: number;
  title: string;
  year: number;
  votes: number;
  position: number;
}

export interface MeetingResults {
  meeting_id: number;
  status: MeetingStatus;
  voting_deadline: string;
  total_votes: number;
  voters: number;
  quorum_required: number;
  quorum_reached: boolean;
  winner: Standing | null;
  standings: Standing[];
}

export interface VoteReceipt {
  id: number;
  nomination_id: number;
  member_id: number;
  created_at: string;
  votes_used: number;
  votes_limit: number;
}

export interface MemberInput {
  name: string;
  email: string;
}

export interface MeetingInput {
  title: string;
  scheduled_at: string;
  voting_deadline: string;
}

export interface NominationInput {
  title: string;
  year: number;
  director?: string | null;
  duration_min?: number;
  description?: string | null;
  proposed_by: number;
}