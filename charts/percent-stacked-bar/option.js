packages.set('percent-stacked-bar',ctx=>stacks(ctx,true));

// Rank shares before rounding. For example 0.1/0.3 and 1/3 are exactly tied.
function peakShare(series,index){
  let peak, count=0;
  series[index].forEach((value,j)=>{
    const total=decimalSum(series.map(row=>row[j]));
    const [denominator,places]=decimalParts(total);
    const [coefficient,scale]=decimalParts(value);
    const numerator=coefficient*10n**BigInt(places-scale);
    const order=peak?numerator*peak.denominator-peak.numerator*denominator:1n;
    if(order>0n){
      peak={j,numerator,denominator,total};
      count=1;
    }else if(order===0n) count++;
  });
  return {j:peak.j,total:peak.total,count};
}
