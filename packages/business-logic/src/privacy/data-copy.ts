import type { PrismaClient } from "@docbook/database";
import { exportTourismData } from "../tourism/privacy";

const iso = (d: Date | null) => d?.toISOString() ?? null;

/**
 * What a person gets as "a copy of my data". Their own entries, and what others
 * recorded about their health. Not in it, and said on the privacy page: the
 * uploaded files themselves, messages, and diary and programme entries.
 */
export async function buildDataCopy(
  db: PrismaClient,
  userId: string,
): Promise<Record<string, unknown>> {
  const mine = { where: { patientUserId: userId } };
  const owned = { where: { ownerUserId: userId } };
  const doctor = { select: { user: { select: { name: true } } } } as const;
  const [
    user,
    appointments,
    prescriptions,
    records,
    profiles,
    vitals,
    activityDays,
    heartHours,
    phoneLink,
    activityDoctorRows,
    workouts,
    labValues,
    labBookings,
    insurance,
    payments,
    reviews,
    tourism,
  ] = await Promise.all([
    db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
        patientProfile: {
          select: {
            abhaNumber: true,
            abhaAddress: true,
            familyMembers: { orderBy: { createdAt: "asc" } },
          },
        },
      },
    }),
    db.appointment.findMany({
      ...mine,
      select: {
        id: true,
        startsAt: true,
        status: true,
        modality: true,
        doctorProfileId: true,
        familyMemberId: true,
        visitAddress: true,
        visitPincode: true,
        doctor,
      },
      orderBy: { startsAt: "asc" },
    }),
    db.prescription.findMany({
      ...mine,
      include: { items: { orderBy: { sortOrder: "asc" } }, doctor },
      orderBy: { createdAt: "asc" },
    }),
    db.healthRecord.findMany({ ...owned, orderBy: { recordDate: "asc" } }),
    db.patientHealthProfile.findMany(owned),
    db.vitalReading.findMany({ ...owned, orderBy: { takenAt: "asc" } }),
    db.activityDay.findMany({ where: { userId }, orderBy: { date: "asc" } }),
    db.heartRateHour.findMany({ where: { userId }, orderBy: [{ date: "asc" }, { hour: "asc" }] }),
    db.phoneHealthLink.findUnique({ where: { userId } }),
    db.activityDoctor.findMany({ where: { userId }, include: { doctorProfile: { select: { displayName: true, user: { select: { name: true } } } } } }),
    db.activitySession.findMany({ where: { userId }, orderBy: { date: "asc" } }),
    db.labValue.findMany({ ...owned, orderBy: { takenOn: "asc" } }),
    db.labBooking.findMany({
      ...mine,
      include: { items: true, clinic: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.patientInsurance.findMany({
      where: { userId },
      include: { provider: { select: { name: true } } },
    }),
    db.payment.findMany({
      where: { payerUserId: userId },
      include: { invoice: true, refunds: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "asc" },
    }),
    db.doctorReview.findMany({ ...mine, orderBy: { createdAt: "asc" } }),
    exportTourismData(db, userId),
  ]);
  const profile = user?.patientProfile;
  return {
    user: user && {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      createdAt: user.createdAt.toISOString(),
    },
    abha: profile?.abhaNumber
      ? { number: profile.abhaNumber, address: profile.abhaAddress }
      : null,
    familyMembers: (profile?.familyMembers ?? []).map((m) => ({
      id: m.id,
      name: m.fullName,
      relationship: m.relationship,
      dateOfBirth: iso(m.dateOfBirth),
      sex: m.sex,
    })),
    healthProfiles: profiles.map((p) => ({
      familyMemberId: p.familyMemberId,
      allergies: p.allergies,
      sex: p.sex,
      dateOfBirth: iso(p.dateOfBirth),
      pregnancy: p.pregnancy,
      heightCm: p.heightCm,
    })),
    appointments: appointments.map(({ doctor: d, ...a }) => ({
      ...a,
      startsAt: a.startsAt.toISOString(),
      doctorName: d.user.name,
    })),
    prescriptions: prescriptions.map((p) => ({
      id: p.id,
      number: p.rxNumber,
      appointmentId: p.appointmentId,
      doctorName: p.doctor.user.name,
      createdAt: p.createdAt.toISOString(),
      complaints: p.complaints,
      diagnosis: p.diagnosis,
      advice: p.advice,
      testsAdvised: p.testsAdvised,
      notes: p.notes,
      followUpDate: iso(p.followUpDate),
      medicines: p.items.map((i) => ({
        name: i.medicineName,
        genericName: i.genericName,
        dosage: i.dosage,
        frequency: i.frequency,
        duration: i.duration,
        timing: i.timing,
        instructions: i.instructions,
        quantity: i.quantity,
      })),
    })),
    healthRecords: records.map((r) => ({
      id: r.id,
      familyMemberId: r.familyMemberId,
      kind: r.kind,
      title: r.title,
      recordDate: iso(r.recordDate),
      contentType: r.contentType,
      sizeBytes: r.sizeBytes,
      addedAt: r.createdAt.toISOString(),
    })),
    readings: vitals.map((v) => ({
      familyMemberId: v.familyMemberId,
      type: v.type,
      value: v.value,
      value2: v.value2,
      context: v.context,
      note: v.note,
      takenAt: v.takenAt.toISOString(),
    })),
    activityDays: activityDays.map((d) => ({
      familyMemberId: d.familyMemberId,
      date: iso(d.date),
      steps: d.steps,
      distanceM: d.distanceM,
      calories: d.calories,
      sleepMinutes: d.sleepMinutes,
      restingPulse: d.restingPulse,
      source: d.source,
    })),
    heartRateByHour: heartHours.map((h) => ({ date: iso(h.date), hour: h.hour, low: h.low, avg: h.avg, high: h.high })),
    phoneHealthSync: phoneLink && {
      platform: phoneLink.platform,
      reads: phoneLink.kinds,
      connectedAt: phoneLink.connectedAt.toISOString(),
      lastSyncAt: phoneLink.lastSyncAt?.toISOString() ?? null,
    },
    activityDoctors: activityDoctorRows.map((r) => ({
      doctor: r.doctorProfile.displayName ?? r.doctorProfile.user.name,
      sharedSince: r.sharedAt?.toISOString() ?? null,
      targetStepsADay: r.targetSteps,
      targetActiveMinutesAWeek: r.targetActive,
      targetNote: r.targetNote,
      targetSetAt: r.targetSetAt?.toISOString() ?? null,
    })),
    workouts: workouts.map((w) => ({
      familyMemberId: w.familyMemberId,
      date: iso(w.date),
      kind: w.kind,
      minutes: w.minutes,
      effort: w.effort,
      source: w.source,
    })),
    labValues: labValues.map((v) => ({
      familyMemberId: v.familyMemberId,
      test: v.test,
      value: v.value,
      takenOn: iso(v.takenOn),
      note: v.note,
    })),
    labBookings: labBookings.map((b) => ({
      id: b.id,
      lab: b.clinic.name,
      status: b.status,
      slotStart: b.slotStart.toISOString(),
      address: b.addressLine,
      pincode: b.pincode,
      phone: b.contactPhone,
      notes: b.notes,
      totalPaise: b.totalPaise,
      items: b.items.map((i) => i.name),
    })),
    insurance: insurance.map((i) => ({
      provider: i.provider.name,
      policyEndsWith: i.policyLast4,
      holderName: i.holderName,
      validUntil: iso(i.validUntil),
    })),
    payments: payments.map((p) => ({
      id: p.id,
      purpose: p.purpose,
      amountPaise: p.amountPaise,
      currency: p.currency,
      status: p.status,
      createdAt: p.createdAt.toISOString(),
      paidAt: iso(p.paidAt),
      invoice: p.invoice && {
        number: p.invoice.invoiceNumber,
        amountPaise: p.invoice.amountPaise,
        taxPaise: p.invoice.taxPaise,
        billingName: p.invoice.billingName,
        issuedAt: p.invoice.issuedAt.toISOString(),
      },
      refunds: p.refunds.map((r) => ({
        amountPaise: r.amountPaise,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
    })),
    reviews: reviews.map((r) => ({
      appointmentId: r.appointmentId,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
    })),
    ...(tourism ? { tourism } : {}),
    exportedAt: new Date().toISOString(),
  };
}
