exports.setup = async (p) => {
  await p.waitForSelector("#identity", { timeout: 12500 });
  await p.fill("[name=name]", "Ava");
  await p.fill("[name=phone]", "9876501234");
  await p.click("#identity button");
  await p.check("input[value=phonepe]");
  await p.click("#chooseApp button");
  await p.check("[name=terms]");
  await p.click("#agree button");
  await p.waitForSelector(".hero");
};
