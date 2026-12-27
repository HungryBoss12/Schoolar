export async function fixtures(page, kind) {
  const role =
    { applicant: "tutor", apply: "tutor", signup: "user" }[kind] || kind;
  const user = {
    id: "person",
    email: "example@example.invalid",
    role: "authenticated",
    app_metadata: {},
    user_metadata: {},
  };
  const profile = {
    id: user.id,
    role,
    full_name: "Robin Chen",
    onboarding_completed: !["signup", "apply"].includes(kind),
    subjects: ["English"],
    contact_details: {},
    is_banned: false,
    tutor_status: kind === "applicant" ? "unconfirmed" : "confirmed",
  };
  if (kind !== "public")
    await page.addInitScript((user) => {
      localStorage.setItem(
        "sb-fzlawmxazlqcbmwvuzpm-auth-token",
        JSON.stringify({
          user,
          access_token: "test-session",
          refresh_token: "fixture-only",
          token_type: "bearer",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
        }),
      );
    }, user);
  await page.route("**/api/admin/status", (route) =>
    route.fulfill({
      json: {
        clickMode: "stub",
        clickConfigured: false,
        supabaseServiceConfigured: false,
        webhookUrls: {},
      },
    }),
  );
  const tests = ["ielts", "sat"].map((type, i) => ({
    id: type,
    type,
    title: i ? "Digital SAT" : "School IELTS mock",
    description: "Timed assessment",
    test_code: "ABC12345",
    sitting_status: i ? "draft" : "live",
    code_status: "active",
  }));
  const questions = [1, 2].map((i) => ({
    id: "q" + i,
    prompt: "Choose the best description of passage " + i + ".",
    kind: "mcq",
    options: ["A comparison", "An introduction", "An explanation"],
  }));
  const results = [1, 2, 2, 3, 4, 4, 4].map((d, i) => ({
    attempt_id: String(i),
    tester_name: "Test account " + i,
    type: "ielts",
    title: "School IELTS mock",
    submitted_at: "2026-12-0" + d + "T09:00:00Z",
    status: "submitted",
    total_score: null,
  }));
  const tutor = {
    user_id: "t1",
    hourly_rate: 150000,
    currency: "UZS",
    published: true,
    availability: { weekly: { mon: [{ start: "10:00", end: "11:00" }] } },
  };
  const people = [
    {
      ...profile,
      role: "user",
      email: user.email,
      created_at: new Date().toISOString(),
    },
    {
      ...profile,
      id: "person2",
      role: "tester",
      email: "test@example.invalid",
      created_at: new Date().toISOString(),
    },
  ];
  const data = {
    tests,
    admin_dashboard: {
      users: 3,
      confirmed_tutors: 2,
      pending_inbox: 1,
      live_sittings: 1,
      recent_attempts: 4,
      recent_bookings: 5,
      testers: 4,
      audit: [
        {
          id: "1",
          created_at: new Date().toISOString(),
          action: "test_started",
        },
      ],
    },
    admin_list_users: people,
    admin_stats: {
      results,
      sittings: 2,
      attempts: 8,
      completion_rate: 87.5,
      ielts_average: null,
      sat_average: null,
      sat_ebrw_average: null,
      sat_math_average: null,
    },
    bookings: ["accepted", "confirmed"].map((status, i) => ({
      id: "b" + (i + 1),
      slot_start: "2030-01-20T15:00:00Z",
      slot_end: "2030-01-20T16:00:00Z",
      status,
      payment_status: "unpaid",
    })),
    app_settings: [{ value: 24 }],
    tutor_profiles: [tutor],
    tutor_review_submissions: [
      { status: "pending", submission_type: "onboarding" },
    ],
  };
  await page.route("https://*.supabase.co/**", (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      name = url.pathname.split("/").pop();
    let json = data[name] || [];
    if (name === "user") json = user;
    if (name === "profiles")
      json = url.searchParams.has("role")
        ? [{ ...profile, id: "t1", bio: "One-on-one language lessons." }]
        : [profile];
    if (
      name === "get_attempt_session" ||
      name === "save_attempt_answers" ||
      name === "enter_test_by_code"
    ) {
      const sat = page.url().includes("id=sat"),
        key = sat ? "ebrw_m1" : "reading";
      json = {
        test: tests[Number(sat)],
        attempt_id: sat ? "sat" : "a",
        status: "in_progress",
        sitting_status: "live",
        section_ends_at: new Date(Date.now() + 2400000).toISOString(),
        current_section_key: key,
        section: {
          id: key,
          section_key: key,
          payload: {
            questions,
            passages: [
              {
                title: "Hills and rivers",
                id: "1",
                text: "The river valley is home to a diverse range of plants. Along the banks, shallow pools protect young fish.",
              },
            ],
          },
        },
      };
    }
    if (
      request.headers().accept?.includes("vnd.pgrst.object") &&
      Array.isArray(json)
    )
      json = json[0] || null;
    return route.fulfill({
      json,
      headers: { "access-control-allow-origin": "*" },
    });
  });
}
