export function mountTrainerConversation(sb, user, root) {
  if (!root || root.dataset.conversationMounted) return;
  root.dataset.conversationMounted = "true";

  const panel = document.createElement("div");
  panel.className = "card";
  panel.setAttribute("aria-labelledby", "trainerConversationTitle");

  const heading = document.createElement("h3");
  heading.id = "trainerConversationTitle";
  heading.textContent = "Message your trainer";

  const intro = document.createElement("p");
  intro.textContent = "Read messages from your assigned trainer and send a reply.";

  const status = document.createElement("p");
  status.className = "status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const conversations = document.createElement("div");
  conversations.className = "trainer-conversations";

  panel.append(heading, intro, status, conversations);
  root.append(panel);

  let assignments = [];
  let busy = false;

  function messageCard(trainerId, rows) {
    const conversation = document.createElement("div");
    conversation.className = "trainer-conversation";
    conversation.style.borderTop = "1px solid var(--line)";
    conversation.style.paddingTop = "16px";
    conversation.style.marginTop = "16px";

    const title = document.createElement("h4");
    title.textContent = "Your trainer conversation";

    const thread = document.createElement("div");
    thread.className = "trainer-message-thread";
    thread.setAttribute("aria-live", "polite");
    thread.style.maxHeight = "360px";
    thread.style.overflowY = "auto";
    thread.style.padding = "12px";
    thread.style.border = "1px solid var(--line)";
    thread.style.borderRadius = "10px";

    if (!rows.length) {
      const empty = document.createElement("p");
      empty.textContent = "No messages yet. Send your trainer a message below.";
      thread.append(empty);
    }

    for (const row of rows) {
      const article = document.createElement("article");
      article.style.padding = "10px 0";
      article.style.borderBottom = "1px solid var(--line)";

      const meta = document.createElement("p");
      meta.style.margin = "0 0 4px";
      const sender = document.createElement("strong");
      sender.textContent = row.sender_id === user.id ? "You" : "Your trainer";
      const time = document.createElement("small");
      const sentAt = new Date(row.created_at);
      time.textContent = Number.isNaN(sentAt.getTime()) ? "" : " · " + sentAt.toLocaleString();
      meta.append(sender, time);

      const body = document.createElement("p");
      body.style.margin = "0";
      body.style.whiteSpace = "pre-wrap";
      body.textContent = row.body;
      article.append(meta, body);
      thread.append(article);
    }

    const form = document.createElement("form");
    form.className = "trainer-message-form";

    const label = document.createElement("label");
    label.textContent = "Your message";
    const input = document.createElement("textarea");
    input.name = "body";
    input.rows = 3;
    input.maxLength = 2000;
    input.required = true;
    input.setAttribute("aria-label", "Your message");
    label.append(input);

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.gap = "10px";
    actions.style.flexWrap = "wrap";

    const send = document.createElement("button");
    send.type = "submit";
    send.textContent = "Send message";

    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.className = "outline";
    refresh.textContent = "Refresh conversation";
    refresh.addEventListener("click", () => loadConversation(trainerId, conversation));

    actions.append(send, refresh);
    form.append(label, actions);
    conversation.append(title, thread, form);

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const bodyText = input.value.trim();
      if (!bodyText || busy) return;

      busy = true;
      send.disabled = true;
      status.textContent = "Sending your message…";
      try {
        const result = await sb.from("evolve_trainer_messages").insert({
          trainer_id: trainerId,
          client_id: user.id,
          sender_id: user.id,
          body: bodyText
        });
        if (result.error) throw result.error;
        input.value = "";
        await loadConversation(trainerId, conversation);
        status.textContent = "Your message was sent.";
      } catch {
        status.textContent = "Your message could not be sent. Please try again.";
      } finally {
        busy = false;
        send.disabled = false;
      }
    });

    return conversation;
  }

  async function loadConversation(trainerId, conversation) {
    const thread = conversation.querySelector(".trainer-message-thread");
    thread.setAttribute("aria-busy", "true");
    try {
      const result = await sb
        .from("evolve_trainer_messages")
        .select("sender_id,body,created_at")
        .eq("trainer_id", trainerId)
        .eq("client_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (result.error) throw result.error;

      const rows = (result.data || []).reverse();
      const fresh = messageCardContent(rows);
      thread.replaceChildren(...fresh);
      thread.scrollTop = thread.scrollHeight;
      status.textContent = "";
    } catch {
      thread.replaceChildren();
      const error = document.createElement("p");
      error.textContent = "Conversation could not be loaded. Refresh and try again.";
      thread.append(error);
      status.textContent = "Trainer messages are temporarily unavailable.";
    } finally {
      thread.removeAttribute("aria-busy");
    }
  }

  function messageCardContent(rows) {
    const fragment = [];
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.textContent = "No messages yet. Send your trainer a message below.";
      fragment.push(empty);
    }

    for (const row of rows) {
      const article = document.createElement("article");
      article.style.padding = "10px 0";
      article.style.borderBottom = "1px solid var(--line)";

      const meta = document.createElement("p");
      meta.style.margin = "0 0 4px";
      const sender = document.createElement("strong");
      sender.textContent = row.sender_id === user.id ? "You" : "Your trainer";
      const time = document.createElement("small");
      const sentAt = new Date(row.created_at);
      time.textContent = Number.isNaN(sentAt.getTime()) ? "" : " · " + sentAt.toLocaleString();
      meta.append(sender, time);

      const body = document.createElement("p");
      body.style.margin = "0";
      body.style.whiteSpace = "pre-wrap";
      body.textContent = row.body;
      article.append(meta, body);
      fragment.push(article);
    }
    return fragment;
  }

  async function loadAssignments() {
    status.textContent = "Checking for your trainer…";
    try {
      const result = await sb
        .from("evolve_trainer_assignments")
        .select("trainer_id")
        .eq("client_id", user.id)
        .eq("active", true)
        .limit(20);
      if (result.error) throw result.error;

      assignments = result.data || [];
      conversations.replaceChildren();
      if (!assignments.length) {
        status.textContent = "No active trainer conversation is available for this account.";
        return;
      }

      for (const assignment of assignments) {
        const conversation = messageCard(assignment.trainer_id, []);
        conversations.append(conversation);
        await loadConversation(assignment.trainer_id, conversation);
      }
    } catch {
      status.textContent = "Trainer conversations are unavailable for this account right now.";
    }
  }

  loadAssignments();
}
