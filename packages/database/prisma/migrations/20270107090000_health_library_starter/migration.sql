-- Starter health library: twelve editorial articles with cover illustrations.
-- Idempotent: an article that already exists (same slug) is left as it is.

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_high-blood-pressure-what-the-numbers-mea$q$, $q$high-blood-pressure-what-the-numbers-mean$q$, $q$High blood pressure: what the numbers mean$q$, $q$How to read a blood pressure reading, which numbers need a doctor's attention, and simple habits that help bring it down.$q$, $q$<p>Blood pressure is the push of blood against the walls of your arteries. A reading has two numbers, written like <strong>120/80 mmHg</strong>. The top number (systolic) is the pressure when the heart beats; the bottom number (diastolic) is the pressure between beats.</p>
<h2>Reading your result</h2>
<ul>
<li><strong>Below 120/80</strong>: normal.</li>
<li><strong>120–139 / 80–89</strong>: higher than ideal. Lifestyle changes help most here.</li>
<li><strong>140/90 or above on repeat checks</strong>: high blood pressure. See a doctor.</li>
<li><strong>180/120 or above</strong> with chest pain, breathlessness, weakness or blurred vision: get emergency care.</li>
</ul>
<p>One high reading is not a diagnosis. Sit quietly for five minutes, keep your arm supported at heart level, and take two readings a minute apart.</p>
<h2>Why it matters</h2>
<p>High blood pressure rarely causes symptoms, yet over years it strains the heart, kidneys, eyes and brain. Checking it regularly is the only way to know.</p>
<h2>Habits that help</h2>
<ul>
<li>Cut down on salt: pickles, papad, packaged snacks and extra salt at the table add up.</li>
<li>Walk briskly for 30 minutes on most days.</li>
<li>Fill half your plate with vegetables, dal and fruit.</li>
<li>Limit alcohol and stop smoking.</li>
<li>Sleep 7–8 hours and find a way to unwind each day.</li>
</ul>
<p>If your doctor prescribes medicine, take it every day even when you feel well, and keep a log of home readings to show at your visit.</p>$q$, $q$/health/covers/blood-pressure.svg$q$, $q$A blood pressure gauge with a heartbeat line$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$cardiology$q$), ARRAY['adults','seniors']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '0 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_living-well-with-type-2-diabetes$q$, $q$living-well-with-type-2-diabetes$q$, $q$Living well with type 2 diabetes$q$, $q$Everyday steps for steady blood sugar: food, movement, checks and the warning signs to watch for.$q$, $q$<p>Type 2 diabetes means the body does not use insulin well, so sugar builds up in the blood. With steady daily habits and the right treatment, most people live full, active lives.</p>
<h2>Food</h2>
<ul>
<li>Use the plate rule: half vegetables, a quarter protein (dal, eggs, paneer, fish), a quarter whole grains (brown rice, millets, whole-wheat roti).</li>
<li>Choose whole fruit over juice, and keep sweets for small portions on special days.</li>
<li>Eat at regular times; avoid long gaps followed by large meals.</li>
</ul>
<h2>Movement</h2>
<p>A 10–15 minute walk after meals lowers sugar spikes. Aim for 150 minutes of activity a week, plus simple strength exercises twice a week.</p>
<h2>Checks to keep up</h2>
<ul>
<li>HbA1c every three months until stable, then as advised.</li>
<li>Yearly eye, kidney (urine and blood) and foot checks.</li>
<li>Blood pressure and cholesterol at every visit.</li>
</ul>
<h2>Know the warning signs</h2>
<p>Low sugar can cause shaking, sweating, confusion or a racing heart. Take 15 g of fast sugar (three teaspoons of sugar in water, or a glass of juice) and recheck in 15 minutes. Very high sugar with heavy thirst, vomiting or drowsiness needs urgent care.</p>
<p>Look at your feet every day for cuts or blisters, and never stop medicines without talking to your doctor.</p>$q$, $q$/health/covers/diabetes.svg$q$, $q$A drop shape beside a blood sugar meter$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$diabetology$q$), ARRAY['adults','seniors']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '2 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_fever-in-children-when-to-see-a-doctor$q$, $q$fever-in-children-when-to-see-a-doctor$q$, $q$Fever in children: when to see a doctor$q$, $q$Most fevers in children are the body fighting an infection. Here is how to care for your child at home and the signs that need a doctor.$q$, $q$<p>A fever is a temperature of <strong>100.4°F (38°C)</strong> or higher. It is usually a sign that the body is fighting an infection, often a common virus.</p>
<h2>Caring for your child at home</h2>
<ul>
<li>Offer plenty of fluids: water, breast milk, ORS, coconut water or soups.</li>
<li>Dress them in light clothes; avoid heavy blankets.</li>
<li>Paracetamol in the dose for your child's weight can ease discomfort. Do not give aspirin to children.</li>
<li>Let them rest; a child who plays when the fever comes down is usually doing well.</li>
</ul>
<h2>See a doctor the same day if</h2>
<ul>
<li>Your baby is under 3 months and has any fever.</li>
<li>The fever lasts more than 2–3 days, or keeps coming back.</li>
<li>Your child drinks very little, passes much less urine, or has a dry mouth.</li>
<li>There is a rash, ear pain, painful urination or a bad cough.</li>
</ul>
<h2>Get emergency care if</h2>
<ul>
<li>Your child is very drowsy, hard to wake or unusually floppy.</li>
<li>They have trouble breathing, a fit (seizure), or a stiff neck.</li>
<li>A rash does not fade when you press a glass against it.</li>
</ul>
<p>Trust your instinct: if your child seems very unwell, seek care even if the temperature is not high.</p>$q$, $q$/health/covers/fever-children.svg$q$, $q$A smiling child with a thermometer$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$pediatrics$q$), ARRAY['children']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '4 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_dengue-prevention-and-warning-signs$q$, $q$dengue-prevention-and-warning-signs$q$, $q$Dengue: prevention and warning signs$q$, $q$How to protect your family from mosquito bites, how dengue usually runs its course, and the danger signs that need hospital care.$q$, $q$<p>Dengue is a viral illness spread by the <em>Aedes</em> mosquito, which bites mostly during the day. It is common during and after the monsoon.</p>
<h2>Prevent bites</h2>
<ul>
<li>Empty standing water every week: coolers, flower pots, buckets, tyres and trays under fridges.</li>
<li>Use window screens, mosquito nets and repellent on exposed skin.</li>
<li>Wear full sleeves and long trousers, especially for children.</li>
</ul>
<h2>Usual symptoms</h2>
<p>High fever, severe body and joint pain, headache, pain behind the eyes, and sometimes a rash. Most people recover in about a week with rest and fluids.</p>
<h2>At home</h2>
<ul>
<li>Drink plenty of fluids: water, ORS, soups and coconut water.</li>
<li>Use paracetamol for fever. Avoid ibuprofen, aspirin and other painkillers unless a doctor advises them, as they raise the risk of bleeding.</li>
<li>Get blood counts checked as your doctor advises.</li>
</ul>
<h2>Danger signs: go to hospital</h2>
<p>These often appear as the fever falls, around day 3 to 7:</p>
<ul>
<li>Severe stomach pain or repeated vomiting</li>
<li>Bleeding from gums or nose, or black stools</li>
<li>Restlessness, drowsiness or cold, clammy skin</li>
<li>Very little urine</li>
</ul>$q$, $q$/health/covers/dengue.svg$q$, $q$A protective shield with a tick mark$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$infectious-disease$q$), ARRAY['all']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '6 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_small-daily-habits-for-a-healthy-heart$q$, $q$small-daily-habits-for-a-healthy-heart$q$, $q$Small daily habits for a healthy heart$q$, $q$Heart health is built in ordinary days. Seven practical habits that lower your risk, and the numbers worth knowing.$q$, $q$<p>Heart disease is a leading cause of illness in India, often at younger ages than elsewhere. The good news: everyday habits make a real difference.</p>
<h2>Seven habits</h2>
<ol>
<li><strong>Move every day.</strong> Brisk walking, cycling, yoga or dancing for 30 minutes.</li>
<li><strong>Eat colour.</strong> Vegetables, fruit, dal, nuts and whole grains at most meals.</li>
<li><strong>Choose oils wisely.</strong> Use less oil overall, rotate oils, and avoid reused frying oil and vanaspati.</li>
<li><strong>Go easy on salt and sugar.</strong> Watch packaged foods, sweets and sugary drinks.</li>
<li><strong>Stay tobacco free.</strong> Including gutka, bidis and second-hand smoke.</li>
<li><strong>Sleep well.</strong> Seven to eight hours; get loud snoring checked.</li>
<li><strong>Know your numbers.</strong> Blood pressure, sugar, cholesterol and waist size.</li>
</ol>
<h2>Know the warning signs of a heart attack</h2>
<p>Chest pain or pressure, pain spreading to the arm, jaw or back, breathlessness, sweating or sudden tiredness. Women and people with diabetes may have milder or unusual symptoms. Call for emergency help straight away; do not wait to see if it passes.</p>$q$, $q$/health/covers/heart-habits.svg$q$, $q$A heart with a heartbeat line$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$cardiology$q$), ARRAY['adults','seniors','women']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '8 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_thyroid-common-questions-answered$q$, $q$thyroid-common-questions-answered$q$, $q$Thyroid problems: common questions answered$q$, $q$What the thyroid does, signs it may be under- or over-active, and what to expect from tests and treatment.$q$, $q$<p>The thyroid is a small, butterfly-shaped gland at the front of the neck. Its hormones set the pace of your metabolism: energy, weight, heart rate and temperature.</p>
<h2>Underactive thyroid (hypothyroidism)</h2>
<p>Tiredness, weight gain, feeling cold, dry skin, constipation, low mood and heavy or irregular periods.</p>
<h2>Overactive thyroid (hyperthyroidism)</h2>
<p>Weight loss despite eating well, a racing heart, shaky hands, sweating, anxiety and poor sleep.</p>
<h2>Testing</h2>
<p>A simple blood test for <strong>TSH</strong>, sometimes with T3 and T4, shows how the thyroid is working. Your doctor may also check for thyroid antibodies or order a neck ultrasound.</p>
<h2>Treatment</h2>
<ul>
<li>Hypothyroidism is usually treated with a daily tablet. Take it on an empty stomach, 30–60 minutes before breakfast, and keep the timing the same each day.</li>
<li>Recheck TSH 6–8 weeks after any dose change.</li>
<li>Tell your doctor if you are planning a pregnancy or are pregnant; thyroid needs change.</li>
</ul>
<p>Most thyroid conditions are very manageable with regular follow-up.</p>$q$, $q$/health/covers/thyroid.svg$q$, $q$A butterfly-shaped thyroid gland$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$endocrinology$q$), ARRAY['adults','women']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '10 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_sleep-better-a-practical-guide$q$, $q$sleep-better-a-practical-guide$q$, $q$Sleep better: a practical guide$q$, $q$Simple, proven changes to fall asleep faster and wake up rested, and when poor sleep needs a doctor.$q$, $q$<p>Good sleep restores the body and mind. Most adults need 7–9 hours; teenagers need a little more.</p>
<h2>Set the rhythm</h2>
<ul>
<li>Wake up at the same time every day, including weekends.</li>
<li>Get morning daylight for 10–15 minutes.</li>
<li>Keep naps short (under 30 minutes) and before 3 pm.</li>
</ul>
<h2>Wind down</h2>
<ul>
<li>Put screens away 30–60 minutes before bed; try reading, light stretching or slow breathing.</li>
<li>Avoid tea, coffee and colas after mid-afternoon, and heavy meals late at night.</li>
<li>Keep the bedroom dark, quiet and cool.</li>
</ul>
<h2>If you cannot sleep</h2>
<p>If you are awake for more than 20 minutes, get up, sit somewhere dim and do something calm until you feel sleepy. Lying in bed worrying makes it harder.</p>
<h2>When to see a doctor</h2>
<p>Loud snoring with pauses in breathing, daytime sleepiness that affects driving or work, or trouble sleeping most nights for more than three months. These are treatable.</p>$q$, $q$/health/covers/sleep.svg$q$, $q$A crescent moon with stars$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$psychiatry$q$), ARRAY['adults','teens','seniors']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '12 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_screen-time-and-eye-strain$q$, $q$screen-time-and-eye-strain$q$, $q$Screen time and eye strain$q$, $q$Why long hours at screens tire the eyes, the 20-20-20 rule, and when to get your eyes checked.$q$, $q$<p>Long hours on laptops and phones can leave eyes tired, dry and blurry, with headaches or a stiff neck. This is called digital eye strain. It is common and usually eased with a few changes.</p>
<h2>The 20-20-20 rule</h2>
<p>Every <strong>20 minutes</strong>, look at something <strong>20 feet</strong> away for <strong>20 seconds</strong>. Set a reminder until it becomes a habit.</p>
<h2>Set up your screen</h2>
<ul>
<li>Keep the screen an arm's length away, with the top at or just below eye level.</li>
<li>Match screen brightness to the room and reduce glare from windows.</li>
<li>Increase the text size rather than leaning in.</li>
</ul>
<h2>Look after dry eyes</h2>
<p>We blink less when we focus on screens. Blink fully and often, drink water, and avoid air blowing directly at your face. Lubricating drops can help; ask your doctor which to use.</p>
<h2>For children</h2>
<p>Encourage outdoor play every day; time outdoors helps protect against short-sightedness.</p>
<h2>See an eye doctor if</h2>
<p>Blurred vision does not settle with rest, you get frequent headaches, or it has been more than two years since your last eye test.</p>$q$, $q$/health/covers/eye-strain.svg$q$, $q$An eye shown on a computer screen$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$ophthalmology$q$), ARRAY['adults','teens','children']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '14 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_back-pain-for-desk-workers$q$, $q$back-pain-for-desk-workers$q$, $q$Back pain for desk workers$q$, $q$Posture, movement and simple stretches to ease and prevent back pain from long hours at a desk.$q$, $q$<p>Most back pain from desk work is caused by staying still for long periods, not by serious damage. It usually improves within a few weeks with movement and good habits.</p>
<h2>Set up your desk</h2>
<ul>
<li>Sit with your back supported, feet flat on the floor and knees about level with your hips.</li>
<li>Keep the screen at eye level and the keyboard close, with relaxed shoulders.</li>
<li>Use a small cushion or rolled towel to support the lower back.</li>
</ul>
<h2>Move often</h2>
<p>Stand up every 30–45 minutes. Take calls while walking, and use stairs where you can. Movement keeps the spine and muscles healthy.</p>
<h2>Simple stretches</h2>
<ul>
<li><strong>Cat–cow</strong> on hands and knees, 10 slow rounds.</li>
<li><strong>Knee to chest</strong> lying on your back, 20 seconds each side.</li>
<li><strong>Seated twist</strong>, gently, 15 seconds each side.</li>
</ul>
<p>Strengthen the core with regular walking, swimming or yoga.</p>
<h2>See a doctor promptly if</h2>
<p>Pain follows a fall or injury, spreads down the leg with numbness or weakness, comes with fever or weight loss, or you have trouble controlling your bladder or bowels.</p>$q$, $q$/health/covers/back-pain.svg$q$, $q$A healthy spine beside a desk$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$orthopedics$q$), ARRAY['adults']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '16 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_coping-with-stress-and-anxiety$q$, $q$coping-with-stress-and-anxiety$q$, $q$Coping with stress and anxiety$q$, $q$Practical ways to calm a busy mind, build daily resilience, and know when to reach out for help.$q$, $q$<p>Stress is a normal response to pressure. When worry becomes constant, affects sleep, work or relationships, or comes with a racing heart and restlessness, it may be anxiety, and help is available.</p>
<h2>Calm the body</h2>
<ul>
<li><strong>Slow breathing:</strong> breathe in for 4 counts, out for 6, for two minutes.</li>
<li><strong>Grounding:</strong> name 5 things you see, 4 you can touch, 3 you hear.</li>
<li>Move daily: a walk, yoga or any activity you enjoy.</li>
</ul>
<h2>Calm the mind</h2>
<ul>
<li>Write worries down and set a short "worry time" each day.</li>
<li>Break big tasks into small next steps.</li>
<li>Limit news and social media when they leave you unsettled.</li>
</ul>
<h2>Protect the basics</h2>
<p>Regular sleep, meals and time with people you trust make the biggest difference. Go easy on caffeine and avoid alcohol as a way to cope.</p>
<h2>Reach out</h2>
<p>Talk to a doctor or counsellor if anxiety lasts more than a few weeks or makes daily life hard. If you ever feel unsafe or think about harming yourself, contact emergency services or the Tele-MANAS helpline <strong>14416</strong> straight away.</p>$q$, $q$/health/covers/stress.svg$q$, $q$A calm green leaf$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$psychology$q$), ARRAY['adults','teens']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '18 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_summer-skin-care-and-sun-safety$q$, $q$summer-skin-care-and-sun-safety$q$, $q$Summer skin care and sun safety$q$, $q$Protect your skin from sunburn, heat rash and tanning, and know which skin changes to show a doctor.$q$, $q$<p>Strong sun and heat can cause sunburn, tanning, heat rash and flare-ups of some skin conditions. A few habits keep skin comfortable through the summer.</p>
<h2>Sun protection</h2>
<ul>
<li>Use a broad-spectrum sunscreen of SPF 30 or more on exposed skin, 15 minutes before going out.</li>
<li>Reapply every 2–3 hours, and after sweating or swimming.</li>
<li>Seek shade between 11 am and 3 pm; use a hat, umbrella and sunglasses.</li>
</ul>
<h2>Heat rash and sweat</h2>
<ul>
<li>Wear loose cotton clothes and change out of sweaty clothes soon.</li>
<li>Bathe with lukewarm water and a mild soap; pat dry, especially skin folds.</li>
<li>Drink plenty of water through the day.</li>
</ul>
<h2>Keep skin balanced</h2>
<p>A light, non-greasy moisturiser suits most skin in summer. Avoid scrubbing hard or trying many new products at once.</p>
<h2>Show a doctor</h2>
<p>A mole that changes in size, shape or colour, a sore that does not heal, a rash with fever, or itching that disturbs sleep.</p>$q$, $q$/health/covers/summer-skin.svg$q$, $q$A bright sun and a sunscreen bottle$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$dermatology$q$), ARRAY['all']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '20 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;

INSERT INTO "health_article" ("id","slug","title","summary","bodyHtml","coverImageUrl","coverAlt","createdById","specialityId","ageGroups","topics","readingMinutes","status","publishedAt","createdAt","updatedAt")
SELECT $q$hlib_vaccines-adults-should-not-miss$q$, $q$vaccines-adults-should-not-miss$q$, $q$Vaccines adults should not miss$q$, $q$Vaccines are not just for children. The ones most adults in India should discuss with their doctor.$q$, $q$<p>Protection from some childhood vaccines fades over time, and some infections are more serious as we get older. Ask your doctor which of these suit you.</p>
<h2>Commonly advised for adults</h2>
<ul>
<li><strong>Influenza (flu):</strong> once a year, especially for people over 50, those with diabetes, heart, lung or kidney disease, and pregnant women.</li>
<li><strong>Tetanus and diphtheria (Td/Tdap):</strong> a booster every 10 years, and Tdap in each pregnancy.</li>
<li><strong>Hepatitis B:</strong> if you were not vaccinated as a child, and for health workers.</li>
<li><strong>Pneumococcal:</strong> for adults over 60 and people with long-term illnesses.</li>
<li><strong>HPV:</strong> helps prevent cervical and some other cancers; best given before age 26, and sometimes later on a doctor's advice.</li>
<li><strong>Shingles:</strong> may be advised after 50.</li>
</ul>
<h2>Before you travel</h2>
<p>Some destinations need typhoid, hepatitis A or other vaccines. Plan four to six weeks ahead.</p>
<h2>Keep a record</h2>
<p>Save your vaccine dates in your health record so your doctor can see what is due at a glance.</p>$q$, $q$/health/covers/adult-vaccines.svg$q$, $q$A shield with a health cross$q$, 'docbook-editorial',
  (SELECT "id" FROM "speciality" WHERE "slug" = $q$general-medicine$q$), ARRAY['adults','seniors','women']::text[], ARRAY[]::text[], 2, 'PUBLISHED', now() - interval '22 days', now(), now()
ON CONFLICT ("slug") DO NOTHING;
