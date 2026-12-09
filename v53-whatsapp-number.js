export function whatsAppNumber(value){
 const raw=String(value||"").trim();
 if(!/^[+\d\s().-]+$/.test(raw))return "";
 let number=raw.replace(/\D/g,"");
 if(number.startsWith("00"))number=number.slice(2);
 else if(/^0\d{9}$/.test(number))number="27"+number.slice(1);
 return /^[1-9]\d{7,14}$/.test(number)?number:"";
}
