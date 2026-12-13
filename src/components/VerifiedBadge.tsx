import React, { useState } from "react";
import { BadgeCheck } from "lucide-react";
import { VerificationBottomSheet } from "./VerificationBottomSheet";

export const VERIFICATION_CATEGORY_META: Record<
  string,
  { label: string; badgeTitle: string; description: string }
> = {
  INDIVIDUAL: {
    label: "Bireysel",
    badgeTitle: "Doğrulanmış Bireysel Hesap",
    description:
      "Tanınan veya Genç Sosyal topluluğu içinde bilinirliği onaylanmış gerçek kişi.",
  },
  CREATOR: {
    label: "İçerik Üreticisi",
    badgeTitle: "Doğrulanmış İçerik Üreticisi",
    description:
      "Düzenli, özgün ve topluluğa değer katan içerik üreten doğrulanmış hesap.",
  },
  ORGANIZATION: {
    label: "Kurum / Marka",
    badgeTitle: "Doğrulanmış Kurum / Marka",
    description:
      "Resmî kurum, şirket, üniversite kulübü veya doğrulanmış organizasyon hesabı.",
  },
  COMMUNITY: {
    label: "Topluluk",
    badgeTitle: "Doğrulanmış Topluluk",
    description:
      "Gerçek, aktif ve topluluk kurallarına uygun faaliyet gösteren doğrulanmış topluluk.",
  },
  PROJECT: {
    label: "Proje",
    badgeTitle: "Doğrulanmış Proje / Takım",
    description:
      "TEKNOFEST projeleri, teknoloji takımları veya özgün öğrenci projelerini temsil eden doğrulanmış hesap.",
  },
};

export function getVerificationCategoryLabel(category?: string | null): string {
  if (!category) return "Doğrulanmış Hesap";
  return VERIFICATION_CATEGORY_META[category]?.label || "Doğrulanmış Hesap";
}

export function getVerificationCategoryBadgeTitle(
  category?: string | null
): string {
  if (!category) return "Doğrulanmış Hesap";
  return VERIFICATION_CATEGORY_META[category]?.badgeTitle || "Doğrulanmış Hesap";
}

export interface VerifiedTargetUser {
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  isVerified: boolean;
  isOfficialAccount?: boolean;
  verificationCategory?: string | null;
  verifiedAt?: string | null;
  createdAt?: string | null;
}

interface VerifiedBadgeProps {
  className?: string;
  iconClassName?: string;
  onClick?: (e: React.MouseEvent) => void;
  withModal?: boolean;
  showCategoryPill?: boolean;
  targetUser?: VerifiedTargetUser;
}

export function VerifiedBadge({
  className = "",
  iconClassName = "w-4 h-4",
  onClick,
  withModal = true,
  showCategoryPill = false,
  targetUser,
}: VerifiedBadgeProps) {
  const [showModal, setShowModal] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onClick) {
      onClick(e);
    } else if (withModal) {
      setShowModal(true);
    }
  };

  const categoryTitle = getVerificationCategoryBadgeTitle(
    targetUser?.verificationCategory
  );
  const categoryShort = targetUser?.verificationCategory
    ? VERIFICATION_CATEGORY_META[targetUser.verificationCategory]?.label
    : null;

  return (
    <>
      <button
        type="button"
        data-plain-btn="true"
        onClick={handleClick}
        title={categoryTitle}
        aria-label={categoryTitle}
        className={`inline-flex items-center gap-1.5 justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 rounded-full hover:opacity-85 active:scale-95 transition-all shrink-0 cursor-pointer ${className}`}
      >
        <BadgeCheck
          className={`fill-sky-500 text-white shrink-0 drop-shadow-[0_1px_2px_rgba(14,165,233,0.35)] ${iconClassName}`}
        />
        {showCategoryPill && categoryShort && (
          <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 tracking-tight whitespace-nowrap">
            {categoryShort}
          </span>
        )}
      </button>

      {withModal && (
        <VerificationBottomSheet
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          targetUser={targetUser}
        />
      )}
    </>
  );
}
