export type PlayerPosition = 'FIELD' | 'GOALKEEPER';
export type PeladaRole = 'ADMIN' | 'MEMBER';
export type MembershipStatus = 'ACTIVE' | 'PENDING';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  photoUrl: string | null;
  isCustomPhoto: boolean;
  avatarUrl: string | null;
  securityQuestion: string;
  isSuperAdmin: boolean;
  createdAt: string;
}

export interface PeladaSummary {
  id: string;
  name: string;
  description: string | null;
  isLegacyDefault: boolean;
  requireApproval: boolean;
  inviteCode: string | null;
  myRole: PeladaRole;
  myStatus: MembershipStatus;
  myPlayerId: string | null;
  totalPlayersCount: number;
  unclaimedPlayersCount: number;
  activeMembersCount: number;
  pendingApprovalsCount: number;
  joinedAt: string;
}

export interface PeladaInviteItem {
  id: string;
  peladaId: string;
  peladaName: string;
  peladaDescription: string | null;
  invitedByUsername: string;
  invitedByDisplayName: string;
  createdAt: string;
}

export interface PeladaMemberItem {
  userId: string;
  username: string;
  displayName: string;
  photoUrl: string | null;
  isCustomPhoto: boolean;
  role: PeladaRole;
  joinedAt: string;
  playerId: string | null;
  playerName: string | null;
}

export interface PeladaPendingMember {
  userId: string;
  username: string;
  displayName: string;
  photoUrl: string | null;
  isCustomPhoto: boolean;
  joinedAt: string;
}

export interface PeladaSentInvite {
  id: string;
  username: string;
  displayName: string;
  createdAt: string;
}

export interface PeladaDetail {
  id: string;
  name: string;
  description: string | null;
  requireApproval: boolean;
  isLegacyDefault: boolean;
  inviteCode: string | null;
  myRole: PeladaRole;
  members: PeladaMemberItem[];
  pendingMembers: PeladaPendingMember[];
  sentInvites: PeladaSentInvite[];
}

export interface UserSearchResult {
  id: string;
  username: string;
  displayName: string;
  photoUrl: string | null;
  isCustomPhoto: boolean;
}

export interface Player {
  id: string;
  peladaId: string | null;
  userId: string | null;
  claimedByUsername: string | null;
  isCurrentUser: boolean;
  isCustomPhoto: boolean;
  name: string;
  photoUrl: string | null;
  position: PlayerPosition;
  physicalRating: number;
  basePhysicalRating: number;
  baseSkillRating: number;
  skillRating: number;
  overallRating: number;
  skillRatingCount: number;
  physicalRatingCount: number;
  ratingCount: number;
  maxRatingsAllowed: number;
  mySkillVote: number | null;
  myPhysicalVote: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AddRatingInput {
  skill?: number; // 0 ou 1.0 a 10.0 (0 = não votou)
  physical?: number; // 0 ou 1.0 a 10.0 (0 = não votou)
  value?: number;
}

export interface CreatePlayerInput {
  name: string;
  photoUrl?: string;
  position?: PlayerPosition;
  physicalRating?: number;
  basePhysicalRating?: number;
  baseSkillRating?: number;
}

export interface UpdatePlayerInput {
  name?: string;
  photoUrl?: string;
  position?: PlayerPosition;
  physicalRating?: number;
  basePhysicalRating?: number;
  baseSkillRating?: number;
}

export interface Team {
  name: string;
  goalkeeper: Player | null;
  fieldPlayers: Player[];
  totalPlayers: number;
}

export interface DrawResponse {
  teamA: Team;
  teamB: Team;
  reserves: Player[];
  differenceScore: number;
  advantageTeam?: string;
  isEquilibrado: boolean;
  drawnAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}
