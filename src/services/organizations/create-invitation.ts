// src/services/organizations/create-invitation.ts
"use server";

import { createHash, randomBytes } from "node:crypto";

import { createClient } from "@/lib/supabase/server";
import {
  type OrganizationRole,
  requireOrganizationContext,
} from "@/lib/auth/organization";
import { requireOrganizationAction } from "@/lib/auth/actions";
import { sendOrganizationInvitation } from "@/services/email/send-organization-invitation";
import { mapInvitationError } from "@/services/organizations/invitation-errors";

const INVITABLE_ROLES: readonly OrganizationRole[] = [
  "admin",
  "teacher",
  "cbt_manager",
  "finance_staff",
];

type InvitationRow = {
  out_id: string;
  out_organization_id: string;
  out_invited_email: string;
  out_intended_role: OrganizationRole;
  out_status: string;
  out_expires_at: string;
  out_created_at: string;
};

function isInvitableRole(
  role: string
): role is OrganizationRole {
  return INVITABLE_ROLES.includes(
    role as OrganizationRole
  );
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function createInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

function hashInvitationToken(token: string): string {
  return createHash("sha256")
    .update(token)
    .digest("hex");
}

export type CreateOrganizationInvitationInput = {
  organizationId: string;
  invitedEmail: string;
  intendedRole: OrganizationRole;
};

export async function createOrganizationInvitation(
  input: CreateOrganizationInvitationInput
) {
  const organizationId = input.organizationId.trim();
  const invitedEmail = normalizeEmail(input.invitedEmail);
  const intendedRole = input.intendedRole;

  if (!organizationId) {
    return {
      success: false,
      error: "Organization is required.",
    };
  }

  if (!invitedEmail || !invitedEmail.includes("@")) {
    return {
      success: false,
      error: "A valid email address is required.",
    };
  }

  if (!isInvitableRole(intendedRole)) {
    return {
      success: false,
      error: "This organization role cannot be invited.",
    };
  }

  const context = await requireOrganizationContext(
    organizationId
  );

  if (!["owner", "admin"].includes(context.role)) {
    return {
      success: false,
      error:
        "You are not authorized to invite organization staff.",
    };
  }

  await requireOrganizationAction(
    organizationId,
    "members.invite"
  );

  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  if (!appUrl) {
    return {
      success: false,
      error: "Application URL is not configured.",
    };
  }

  const supabase = await createClient();

  const {
    data: organization,
    error: organizationError,
  } = await supabase
    .from("organizations")
    .select("id, name, organization_code, status")
    .eq("id", organizationId)
    .maybeSingle();

  if (
    organizationError ||
    !organization ||
    organization.id !== organizationId
  ) {
    return {
      success: false,
      error: "Organization not found.",
    };
  }

  if (organization.status !== "active") {
    return {
      success: false,
      error: "This organization is not active.",
    };
  }

  const rawToken = createInvitationToken();
  const tokenHash = hashInvitationToken(rawToken);

  const { data, error: createError } = await supabase
    .rpc("create_organization_invitation", {
      target_organization_id: organizationId,
      target_email: invitedEmail,
      target_role: intendedRole,
      target_token_hash: tokenHash,
    })
    .single();

  const invitation = data as InvitationRow | null;

  if (createError || !invitation) {
    return {
      success: false,
      error: mapInvitationError(createError, {
        conflict:
          "A pending invitation already exists for this email.",
        fallback:
          "Unable to create organization invitation.",
      }),
    };
  }

  const invitationUrl =
    `${appUrl.replace(/\/$/, "")}` +
    `/join/${organization.organization_code}` +
    `?token=${encodeURIComponent(rawToken)}`;

  try {
    await sendOrganizationInvitation({
      invitedEmail: invitation.out_invited_email,
      organizationName: organization.name,
      organizationCode: organization.organization_code,
      intendedRole: invitation.out_intended_role,
      invitationUrl,
      expiresAt: invitation.out_expires_at,
    });
  } catch {
    const { error: revokeError } = await supabase.rpc(
      "revoke_organization_invitation",
      {
        target_organization_id: organizationId,
        target_invitation_id: invitation.out_id,
      }
    );

    return {
      success: false,
      error: revokeError
        ? "The invitation could not be delivered and could not be cancelled automatically. Please cancel it from the invitations list."
        : "The invitation could not be delivered. No active invitation was created.",
    };
  }

  return {
    success: true,
    invitation: {
      id: invitation.out_id,
      organizationId: invitation.out_organization_id,
      invitedEmail: invitation.out_invited_email,
      intendedRole: invitation.out_intended_role,
      status: invitation.out_status,
      expiresAt: invitation.out_expires_at,
      createdAt: invitation.out_created_at,
    },
  };
  }
