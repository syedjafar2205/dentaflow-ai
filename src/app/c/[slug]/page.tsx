import { notFound } from "next/navigation";
import { ClinicLoginForm } from "@/components/ClinicLoginForm";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ClinicLoginPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug: rawSlug } = await params;
  const slug = rawSlug.toLowerCase().trim();

  const clinic = await prisma.clinic.findFirst({
    where: { slug, isActive: true },
    select: { id: true, slug: true, name: true, city: true, state: true },
  });

  if (!clinic) {
    notFound();
  }

  return (
    <ClinicLoginForm
      slug={clinic.slug}
      clinicName={clinic.name}
      city={clinic.city}
      state={clinic.state}
    />
  );
}
