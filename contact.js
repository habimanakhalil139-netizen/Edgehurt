const menuButton = document.getElementById("mobile-menu");
const nav = document.getElementById("main-nav");

if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
  });
}

const form = document.getElementById("contact-form");
const submitButton = document.getElementById("contact-submit");
const statusMessage = document.getElementById("contact-status");

if (form && submitButton && statusMessage) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    submitButton.disabled = true;
    submitButton.textContent = "SENDING…";
    statusMessage.classList.remove("error");
    statusMessage.textContent = "Sending your message to EDGEhurt…";

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: document.getElementById("contact-name").value.trim(),
          email: document.getElementById("contact-email").value.trim(),
          message: document.getElementById("contact-message").value.trim(),
          website: document.getElementById("website").value.trim()
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Your message could not be sent.");

      form.reset();
      statusMessage.textContent = data.message;
    } catch (error) {
      statusMessage.classList.add("error");
      statusMessage.textContent = error.message || "Your message could not be sent. Please try WhatsApp.";
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = 'SEND MESSAGE <span aria-hidden="true">↗</span>';
    }
  });
}
