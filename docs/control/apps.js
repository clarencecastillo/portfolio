// Integrations: one app is chosen at a time, and the box below says what it is used for.
{
  const apps = document.getElementById("apps"), choices = [...apps.querySelectorAll("input")];
  const pick = (choice) => { for (const other of choices) document.getElementById(`uses-${other.value}`).hidden = other !== choice; };
  for (const choice of choices) {
    choice.disabled = false;
    choice.addEventListener("change", () => pick(choice));
  }
  pick(choices.find((choice) => choice.checked) || choices[0]);
}
