/**
 * ML Candidate Hiring & Salary Range Prediction Engine
 */

function predictHiringMetrics({ techScore = 75, commScore = 75, wpm = 130, fillerWords = 2, atsScore = 80 }) {
    // 1. Calculate Weighted Machine Learning Score
    const techWeight = 0.45;
    const commWeight = 0.25;
    const atsWeight = 0.20;
    const paceBonus = (wpm >= 110 && wpm <= 160) ? 10 : 0;
    const fillerPenalty = Math.min(15, fillerWords * 2.5);

    let rawScore = (techScore * techWeight) + (commScore * commWeight) + (atsScore * atsWeight) + paceBonus - fillerPenalty;
    const hiringProbability = Math.min(96, Math.max(35, Math.round(rawScore)));

    // 2. Estimate Market Salary Bracket based on Hiring Probability & Tech Score
    let baseLPA = 6;
    if (hiringProbability >= 85) baseLPA = 18;
    else if (hiringProbability >= 70) baseLPA = 12;
    else if (hiringProbability >= 55) baseLPA = 8;

    const minLPA = Math.round(baseLPA * (techScore / 80));
    const maxLPA = Math.round(minLPA * 1.45);

    const minUSD = Math.round(minLPA * 6.5);
    const maxUSD = Math.round(maxLPA * 6.5);

    const salaryRangeFormatted = `₹${minLPA} - ₹${maxLPA} LPA ($${minUSD}k - $${maxUSD}k /yr)`;

    // 3. Determine Candidate Tier Classification
    let readinessTier = 'Developing Candidate';
    let tierColor = '#eab308';

    if (hiringProbability >= 85) {
        readinessTier = 'Top 5% Elite Candidate';
        tierColor = '#22c55e';
    } else if (hiringProbability >= 70) {
        readinessTier = 'Strong Product Hire';
        tierColor = '#3b82f6';
    } else if (hiringProbability >= 55) {
        readinessTier = 'Qualified Candidate';
        tierColor = '#8b5cf6';
    }

    // 4. Identify Strength and Key Growth Area
    let topStrength = 'Balanced Technical & Verbal Skills';
    if (techScore >= commScore && techScore >= 80) topStrength = 'High Technical Accuracy & Logical Depth';
    else if (commScore > techScore && commScore >= 80) topStrength = 'Exceptional Verbal Communication & Clarity';
    else if (atsScore >= 85) topStrength = 'High ATS Keyword & Resume Alignment';

    let keyImprovementArea = 'Maintain regular practice to build confidence';
    if (fillerWords > 3) keyImprovementArea = 'Reduce filler word usage during technical explanations';
    else if (wpm < 100) keyImprovementArea = 'Increase speaking cadence and response speed';
    else if (techScore < 70) keyImprovementArea = 'Strengthen core computer science & domain concepts';

    return {
        hiringProbability,
        salaryRangeFormatted,
        minLPA,
        maxLPA,
        minUSD,
        maxUSD,
        readinessTier,
        tierColor,
        topStrength,
        keyImprovementArea
    };
}

module.exports = { predictHiringMetrics };
