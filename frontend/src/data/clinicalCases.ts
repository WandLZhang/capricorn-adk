export interface ClinicalMutation {
  gene: string;
  alteration: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  targetingDrugs?: string[];
  pathway?: string;
}

export interface ClinicalCase {
  id: string;
  name: string;
  diagnosis: string;
  summary: string;
  mutations: ClinicalMutation[];
  biologyOverview?: string;
}

export const tAllCase: ClinicalCase = {
  id: 'tall-001',
  name: 'T-ALL Case Study',
  diagnosis: 'T-cell Acute Lymphoblastic Leukemia (T-ALL)',
  summary: '9-year-old girl with T-ALL, on ALLTogether treatment (not in study), refractory disease',
  biologyOverview: 'Low TMB 0.4 mut/mb, significant alterations in JAK/STAT pathway',
  mutations: [
    {
      gene: 'KMT2A-CBL',
      alteration: 'fusion t(9;11)',
      priority: 'high',
      description: 'KMT2A regulates gene expression during hematopoiesis; rare fusion accounting for 2-5% of T-ALL cases',
      targetingDrugs: ['SNDX-5613 (Menin inhibitor)'],
      pathway: 'Epigenetic regulation'
    },
    {
      gene: 'JAK3',
      alteration: 'V573A mutation',
      priority: 'critical',
      description: 'Gain of function mutation resulting in constitutive phosphorylation and STAT5/ERK activation',
      targetingDrugs: ['Ruxolitinib', 'Selumetinib/Trametinib'],
      pathway: 'JAK/STAT'
    },
    {
      gene: 'JAK1',
      alteration: 'overexpression (Z-score 3.3)',
      priority: 'medium',
      description: 'Key role in interferon and cytokine signal transduction',
      targetingDrugs: ['Ruxolitinib'],
      pathway: 'JAK/STAT'
    },
    {
      gene: 'LIFR',
      alteration: 'overexpression (Z-score 9.4)',
      priority: 'low',
      description: 'Activates JAK/STAT3, MAPK, AKT, mTOR pathways',
      targetingDrugs: ['MSC-1 (Anti-LIF antibody)'],
      pathway: 'JAK/STAT'
    },
    {
      gene: 'EGFR',
      alteration: 'overexpression',
      priority: 'low',
      description: 'Associated with poor clinical outcomes in AML',
      targetingDrugs: ['Cetuximab', 'Erlotinib'],
      pathway: 'MAPK/ERK'
    }
  ]
};

export interface TreatmentRecommendation {
  drug: string;
  target: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  type: 'on-label' | 'off-label' | 'clinical-trial';
  studyId?: string;
  notes?: string;
}

export const generateRecommendations = (mutations: ClinicalMutation[]): TreatmentRecommendation[] => {
  const recommendations: TreatmentRecommendation[] = [];
  
  mutations.forEach(mutation => {
    if (mutation.targetingDrugs) {
      mutation.targetingDrugs.forEach(drug => {
        const isClinicaTrial = drug.includes('NCT') || drug.includes('study');
        recommendations.push({
          drug: drug.split(' ')[0], // Extract drug name
          target: `${mutation.gene} ${mutation.alteration}`,
          priority: mutation.priority,
          type: isClinicaTrial ? 'clinical-trial' : 'off-label',
          studyId: drug.match(/NCT\d+/)?.[0],
          notes: mutation.pathway ? `Targets ${mutation.pathway} pathway` : undefined
        });
      });
    }
  });
  
  // Sort by priority
  const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  return recommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
};
