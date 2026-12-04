// Every person, company, relationship and interaction in this module is fictional.
// Reserved .example domains are intentional: these records are never live prospects.
const DAY = 86_400_000;

export function createSampleState(now = new Date()) {
  const anchor = new Date(now);
  if (Number.isNaN(anchor.getTime())) throw new TypeError('A valid sample date is required.');
  const at = offset => new Date(anchor.getTime() + offset * DAY).toISOString();
  const day = offset => at(offset).slice(0, 10);
  const createdAt = at(-24);
  const updatedAt = at(-1);
  const person = (id, name, company, title, email, status, priority, nextFollowUp, notes, doNotContact = false) => ({
    id, name, company, title, email, linkedin: '', status, priority, nextFollowUp, notes,
    doNotContact, createdAt, updatedAt,
  });
  const contacts = [
    person('person-mara', 'Mara Ellis', 'Alder Street Bakery', 'Owner', 'mara@alder-bakery.example', 'In conversation', 'High', day(-1), 'Fictional example: wants an easier way for customers to request catering. Ask about the current order process.'),
    person('person-dev', 'Dev Patelson', 'Juniper Cycle Works', 'General manager', 'dev@juniper-cycle.example', 'Contacted', 'High', day(0), 'Fictional example: sent a short introduction. No reply recorded yet.'),
    person('person-riley', 'Riley Chenley', 'Northline Fitness', 'Founder', 'riley@northline-fit.example', 'In conversation', 'High', day(1), 'Fictional example: proposal covers a class schedule and trial booking page.'),
    person('person-avery', 'Avery Brooks', 'Cedar Pet Care', 'Practice manager', 'avery@cedar-pet.example', 'In conversation', 'High', day(0), 'Fictional example: discuss scope and who approves the budget.'),
    person('person-sam', 'Sam Okoro', 'Orchard Ceramics', 'Studio owner', 'sam@orchard-ceramics.example', 'Customer', 'Medium', day(7), 'Fictional example: website project won; schedule the kickoff.'),
    person('person-noor', 'Noor Bell', 'Wren Home Goods', 'Owner', 'noor@wren-home.example', 'Not a fit', 'Low', '', 'Fictional example: chose to pause the project. Respect the request for no further outreach.', true),
    person('person-jules', 'Jules Moreno', 'Pine & Paper', 'Co-founder', 'jules@pine-paper.example', 'New', 'Medium', day(3), 'Fictional example: a local business directory suggested a possible website refresh. Need to validate fit.'),
    person('person-leo', 'Leo Hartwell', 'Seabright Tutors', 'Director', 'leo@seabright-tutors.example', 'In conversation', 'Medium', day(2), 'Fictional example: discovery call identified a need to explain the tutoring packages.'),
    person('person-eden', 'Eden Farrow', 'Alder Street Bakery', 'Operations lead', 'eden@alder-bakery.example', 'New', 'Medium', '', 'Fictional example: possible project stakeholder; involvement has not been confirmed.'),
    person('person-tess', 'Tess Vale', 'Meadow Bookshop', 'Owner', 'tess@meadow-books.example', 'New', 'Low', day(5), 'Fictional example: research whether events and preorders are a priority.'),
    person('person-owen', 'Owen Solis', 'Brookside Gardens', 'Owner', 'owen@brookside-gardens.example', 'New', 'Medium', '', 'Fictional example: an existing acquaintance. No commercial interest established.'),
    person('person-iman', 'Iman Reed', 'Copper Kettle Classes', 'Founder', 'iman@copper-kettle.example', 'New', 'Low', day(6), 'Fictional example: potential discovery interview about class enrollment.'),
  ];

  const route = ['discovery', 'contacted', 'qualified', 'proposal', 'negotiation', 'won'];
  const deal = (id, title, company, contactId, stage, value, closeIn, nextStep, followIn, notes) => {
    const stages = stage === 'lost' ? ['discovery', 'contacted', 'lost'] : route.slice(0, route.indexOf(stage) + 1);
    const lastChange = {discovery: -1, contacted: -5, qualified: -6, proposal: -3, negotiation: -2, won: -2, lost: -5}[stage];
    return {
      id, title, company, contactId, stage, value, expectedCloseDate: day(closeIn), nextStep,
      nextFollowUp: followIn === null ? '' : day(followIn), notes,
      history: stages.map((to, index) => ({id: `${id}-stage-${index}`, from: index ? stages[index - 1] : null, to, at: at(lastChange - (stages.length - index - 1) * 3)})),
      createdAt, updatedAt,
    };
  };
  const deals = [
    deal('deal-bakery', 'Catering inquiry website', 'Alder Street Bakery', 'person-mara', 'qualified', 4200, 21, 'Confirm catering inquiry requirements with Mara.', -1, 'Fictional opportunity. Budget is a sample estimate, not a customer commitment.'),
    deal('deal-cycle', 'Service booking page', 'Juniper Cycle Works', 'person-dev', 'contacted', 2800, 35, 'Ask whether online service requests are a current priority.', 0, 'Fictional opportunity. A sent introduction alone does not establish buying intent.'),
    deal('deal-fitness', 'Class schedule and trial signup', 'Northline Fitness', 'person-riley', 'proposal', 6500, 14, 'Walk through the proposal and confirm the decision process.', 1, 'Fictional opportunity. Proposal prepared for discussion.'),
    deal('deal-pet', 'New client welcome website', 'Cedar Pet Care', 'person-avery', 'negotiation', 5400, 10, 'Resolve the content handoff and review the final scope.', 0, 'Fictional opportunity. Closing is not guaranteed.'),
    deal('deal-ceramics', 'Workshop registration refresh', 'Orchard Ceramics', 'person-sam', 'won', 3600, -2, 'Schedule project kickoff.', 7, 'Fictional won example. No actual sale occurred.'),
    deal('deal-home', 'Seasonal catalog website', 'Wren Home Goods', 'person-noor', 'lost', 4800, -5, 'No follow-up requested.', null, 'Fictional lost example: project paused. Contact is marked do not contact.'),
    deal('deal-paper', 'Storefront website discovery', 'Pine & Paper', 'person-jules', 'discovery', 0, 45, 'Validate the website problem before estimating a project.', 3, 'Fictional opportunity. Value is unknown and recorded as zero.'),
    deal('deal-tutors', 'Tutoring package website', 'Seabright Tutors', 'person-leo', 'qualified', 3200, 28, 'Confirm package details and who owns the decision.', 2, 'Fictional opportunity. Need to corroborate requirements before proposing scope.'),
  ];

  const networkEntry = (id, name, company, title, email, category, affiliation, relationship, contactId = '') => ({
    id, name, company, title, email, linkedin: '', category, affiliation, relationship, contactId,
    notes: 'Fictional network example. No live profile, actual relationship or introduction is implied.',
  });
  const network = [
    networkEntry('network-dev', 'Dev Patelson', 'Juniper Cycle Works', 'General manager', 'dev@juniper-cycle.example', 'LinkedIn', 'Local independent businesses', 'Fictional direct connection; no introduction promised.', 'person-dev'),
    networkEntry('network-eden', 'Eden Farrow', 'Alder Street Bakery', 'Operations lead', 'eden@alder-bakery.example', 'LinkedIn', 'Local independent businesses', 'Fictional connection; project involvement unconfirmed.', 'person-eden'),
    networkEntry('network-hope', 'Hope Marlow', 'Westgate Photo Studio', 'Photographer', 'hope@westgate-photo.example', 'LinkedIn', 'Creative collaborators', 'Fictional connection; possible conversation about complementary services.'),
    networkEntry('network-kit', 'Kit Ellery', 'Birch Trail Consulting', 'Consultant', 'kit@birch-trail.example', 'LinkedIn', 'Creative collaborators', 'Fictional connection; have not asked for an introduction.'),
    networkEntry('network-riley', 'Riley Chenley', 'Northline Fitness', 'Founder', 'riley@northline-fit.example', 'School', 'Riverton College', 'Fictional classmate; comfortable asking for a conversation.', 'person-riley'),
    networkEntry('network-iman', 'Iman Reed', 'Copper Kettle Classes', 'Founder', 'iman@copper-kettle.example', 'School', 'Riverton College', 'Fictional fellow alum; have not spoken about the business.', 'person-iman'),
    networkEntry('network-mica', 'Mica Lennox', 'Elm Workshop', 'Studio manager', 'mica@elm-workshop.example', 'School', 'Riverton College', 'Fictional shared school affiliation; familiarity unconfirmed.'),
    networkEntry('network-avery', 'Avery Brooks', 'Cedar Pet Care', 'Practice manager', 'avery@cedar-pet.example', 'Company', 'Former Willow Creative colleagues', 'Fictional former colleague; willing to discuss the project.', 'person-avery'),
    networkEntry('network-lena', 'Lena Mercer', 'Willow Creative', 'Designer', 'lena@willow-creative.example', 'Company', 'Former Willow Creative colleagues', 'Fictional former teammate; any customer introduction would need a separate ask.'),
    networkEntry('network-ellis', 'Ellis Rowan', 'Maple Print Studio', 'Account manager', 'ellis@maple-print.example', 'Company', 'Past project collaborators', 'Fictional past collaborator; no referral agreed.'),
    networkEntry('network-mara', 'Mara Ellis', 'Alder Street Bakery', 'Owner', 'mara@alder-bakery.example', 'My contacts', 'Neighborhood business group', 'Fictional acquaintance who has discussed a website project.', 'person-mara'),
    networkEntry('network-sam', 'Sam Okoro', 'Orchard Ceramics', 'Studio owner', 'sam@orchard-ceramics.example', 'My contacts', 'Neighborhood business group', 'Fictional client relationship.', 'person-sam'),
    networkEntry('network-owen', 'Owen Solis', 'Brookside Gardens', 'Owner', 'owen@brookside-gardens.example', 'My contacts', 'Personal contacts', 'Fictional acquaintance; no business interest established.', 'person-owen'),
    networkEntry('network-tess', 'Tess Vale', 'Meadow Bookshop', 'Owner', 'tess@meadow-books.example', 'My contacts', 'Neighborhood business group', 'Fictional contact; discovery conversation has not happened.', 'person-tess'),
  ];

  const interaction = (id, contactId, dealId, type, summary, daysAgo) => ({
    id, contactId, dealId, type, summary: `Fictional example: ${summary}`, occurredAt: at(-daysAgo), createdAt: at(-daysAgo),
  });
  const interactions = [
    interaction('interaction-01', 'person-mara', 'deal-bakery', 'Meeting', 'discussed how catering requests arrive by phone and email.', 20),
    interaction('interaction-02', 'person-mara', 'deal-bakery', 'Reply received', 'Mara agreed to review an outline of the inquiry page.', 8),
    interaction('interaction-03', 'person-mara', 'deal-bakery', 'Note', 'Need to validate whether the operations team would use the proposed form.', 3),
    interaction('interaction-04', 'person-dev', 'deal-cycle', 'Email sent', 'sent a short introduction about service booking workflows.', 5),
    interaction('interaction-05', 'person-riley', 'deal-fitness', 'Call', 'walked through the current class schedule and booking process.', 18),
    interaction('interaction-06', 'person-riley', 'deal-fitness', 'Meeting', 'discussed a scope for the schedule and trial signup page.', 11),
    interaction('interaction-07', 'person-riley', 'deal-fitness', 'Email sent', 'shared the proposed scope for Riley to review.', 3),
    interaction('interaction-08', 'person-avery', 'deal-pet', 'Call', 'discussed new client questions and content ownership.', 17),
    interaction('interaction-09', 'person-avery', 'deal-pet', 'Reply received', 'Avery asked to clarify the content handoff before proceeding.', 2),
    interaction('interaction-10', 'person-sam', 'deal-ceramics', 'Meeting', 'reviewed the registration workflow and launch requirements.', 19),
    interaction('interaction-11', 'person-sam', 'deal-ceramics', 'Email sent', 'sent the final scope after the review meeting.', 7),
    interaction('interaction-12', 'person-sam', 'deal-ceramics', 'Reply received', 'Sam accepted the sample project scope; the example deal was marked won.', 2),
    interaction('interaction-13', 'person-noor', 'deal-home', 'Call', 'discussed a seasonal catalog; the project was later paused.', 16),
    interaction('interaction-14', 'person-noor', 'deal-home', 'Reply received', 'Noor paused the project and requested no further follow-up.', 5),
    interaction('interaction-15', 'person-leo', 'deal-tutors', 'Meeting', 'Leo described the current tutoring package inquiry process.', 6),
    interaction('interaction-16', 'person-owen', '', 'Note', 'possible discovery interview; no outreach or commercial interest recorded.', 4),
  ];
  const draft = (id, contactId, subject, body) => ({
    id, contactId, subject, body, version: 1, status: 'draft', approval: null, createdAt: at(-1), updatedAt: at(-1),
  });
  const drafts = [
    draft('draft-mara', 'person-mara', 'Catering page next steps', 'Hi Mara,\n\nThanks for walking me through your catering requests. Would you have 15 minutes this week to review an outline for the inquiry page and check that it would fit your team’s process?\n\nThanks,\nCasey'),
    draft('draft-dev', 'person-dev', 'A quick question about service bookings', 'Hi Dev,\n\nHope your week is going well! I’m Casey from Harborlight Design. I’m learning how local bike shops handle service booking requests and wondered if you’d be open to a short conversation.\n\nWould 15 minutes sometime next week work?\n\nThanks,\nCasey'),
    draft('draft-leo', 'person-leo', 'Following up on tutoring packages', 'Hi Leo,\n\nThanks again for sharing how families ask about your tutoring packages. I put together a few questions to help clarify what the website should explain. Would you have 15 minutes to work through them together?\n\nThanks,\nCasey'),
  ];

  return {
    schemaVersion: 1, revision: 0,
    profile: {
      businessName: 'Harborlight Design',
      description: 'Fictional sample business: a small design studio building practical websites for local businesses.',
      idealCustomer: 'Fictional independent local businesses that want clearer service information and a simpler inquiry process.',
      senderName: 'Casey Rowan', senderEmail: 'casey@harborlight-design.example', currency: 'USD',
    },
    contacts, deals, network, interactions, drafts,
    activity: [{id: 'activity-sample', type: 'sample', summary: 'Loaded fictional sample data. These records are for exploration and are not customer evidence.', at: anchor.toISOString()}],
  };
}
