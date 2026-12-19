function playerKey(name) {
  return name.normalize('NFC').replace(/\s+/gu,'').toUpperCase();
}
function validPlayer(name) {
  return /^[\p{L}\p{N}_-]{1,12}$/u.test(name);
}
function earn(ms, wrong) {
  const bonus=Math.max(0,100-Math.floor(ms/100));
  return Math.max(10,100+bonus-40*wrong);
}
function runPoints(correct, combo, speed, remaining){
  if(!correct)return 0;
  return Math.round((100+Math.min(10,combo-1)*5+Math.floor(remaining*40/1000))*[.9,1,1.15][speed]);
}
function limitMs(level,index){
  const [first,last]=[[15,8],[12,6],[10,5],[8,3]][level];
  return Math.round((first-(first-last)*index/19)*10)*100;
}
