// src/services/organizations/invitation-errors.ts

type RpcError = {
  code?: string | null;
  message?: string | null;
} | null;

type InvitationErrorOptions = {
  conflict?: string;
  fallback: string;
};

export function mapInvitationError(
  error: RpcError,
  options: InvitationErrorOptions
): string {
  switch (error?.code) {
    case "JD401":
      return "Please sign in to continue.";
    case "JD403":
      return "You are not authorized to manage invitations for this organization.";
    case "JD404":
      return "Invitation not found.";
    case "JD409":
      return (
        options.conflict ??
        "This invitation cannot be changed right now."
      );
    case "JD422":
      return error?.message ?? options.fallback;
    default:
      return options.fallback;
  }
        }
