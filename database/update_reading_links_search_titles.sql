-- Uses each page's search title on the card, as Neal asked. Run January 1, 2027, after migration_reading_links.sql.
update reading_links l set title = v.title, updated_at = now()
from (values
  ('/articles/learning-to-trust/', 'Learning to Trust After My Husband Got Sober'),
  ('/articles/letting-go/', 'Can’t Sleep from Worry? Let Go of the Night Shift'),
  ('/articles/one-day-at-a-time/', 'One Day at a Time: A Father’s Story of Separation'),
  ('/articles/the-line-i-kept-moving/', 'The Line I Kept Moving: Boundaries with My Mother'),
  ('/articles/the-stories-we-tell-ourselves/', 'The Stories We Tell Ourselves About Rejection'),
  ('/articles/understanding-the-disease/', 'Is Alcoholism a Disease? What Families Should Know'),
  ('/articles/voices-from-the-grave/', 'Voices from the Grave: Old Family Rules That Linger'),
  ('/articles/who-am-i-behind-the-mask/', 'Who Am I Behind the Mask? On People-Pleasing'),
  ('/articles/your-first-al-anon-meeting/', 'Your First Al-Anon Meeting: What to Expect'),
  ('/guides/boundaries/', 'How to Set Boundaries with Someone Who Drinks'),
  ('/guides/detachment-with-love/', 'What Is Detachment with Love? How to Practice It'),
  ('/guides/surrender/', 'How to Stop Trying to Control Someone’s Drinking'),
  ('/guides/trusting-a-higher-power/', 'Trusting a Higher Power When You Don’t Believe'),
  ('/steps/al-anon-step-1-honesty/', 'Al-Anon Step 1: Accepting What We Can’t Control'),
  ('/steps/al-anon-step-10-growth/', 'Al-Anon Step 10: Keeping an Honest Inventory'),
  ('/steps/al-anon-step-11-connection/', 'Al-Anon Step 11: Prayer and Meditation'),
  ('/steps/al-anon-step-12-service/', 'Al-Anon Step 12: Carrying the Message'),
  ('/steps/al-anon-step-2-hope/', 'Al-Anon Step 2: Coming to Believe'),
  ('/steps/al-anon-step-3-faith/', 'Al-Anon Step 3: Trusting a Higher Power'),
  ('/steps/al-anon-step-4-courage/', 'Al-Anon Step 4: An Honest Look at Ourselves'),
  ('/steps/al-anon-step-5-integrity/', 'Al-Anon Step 5: Trusting Another Person'),
  ('/steps/al-anon-step-6-willingness/', 'Al-Anon Step 6: Becoming Willing to Change'),
  ('/steps/al-anon-step-7-humility/', 'Al-Anon Step 7: Asking to Remove Shortcomings'),
  ('/steps/al-anon-step-8-responsibility/', 'Al-Anon Step 8: Willing to Make Amends'),
  ('/steps/al-anon-step-9-repair/', 'Al-Anon Step 9: Making Amends Without Harm')
) v(path, title) where l.path = v.path and l.link_type <> 'reading';
