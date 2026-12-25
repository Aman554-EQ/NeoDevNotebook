// Visualizations usable in content/ml lessons (auto-registered by scripts/gen-viz-registry.ts).
import { GbmCompareViz } from "./classical/gbm-viz"
import { KernelLiftViz } from "./classical/kernel-viz"
import {
  BaggingVotesViz,
  BayesUpdateViz,
  BoostingResidualsViz,
  KnnViz,
  MarginExplorerViz,
  TreeSplitBuilderViz,
} from "./classical/supervised-viz"
import {
  ActivationGalleryViz,
  AutogradGraphViz,
  BackpropFlowViz,
  DropoutMaskViz,
  ForwardPassStepperViz,
  FreezeLayersViz,
  GradientFlowDepthViz,
  LossCurveDoctorViz,
} from "./deep/deep-viz"
import { OptimizerRaceViz } from "./deep/race-viz"
import { ConfusionMatrixViz, ThresholdRocPrViz } from "./evaluation/classification-viz"
import { KFoldViz } from "./evaluation/kfold-viz"
import { ResidualViz } from "./evaluation/residual-viz"
import { DataSplitterViz } from "./foundations/data-splitter-viz"
import { EntropyViz } from "./foundations/entropy-viz"
import { LearningTypesViz } from "./foundations/learning-types-viz"
import { RecipeViz } from "./foundations/recipe-viz"
import { TrainingLoopViz } from "./foundations/training-loop-viz"
import { BiasVarianceViz } from "./regression/bias-variance-viz"
import { CostBowlViz, DescentOnSurfaceViz } from "./regression/cost-bowl-viz"
import { DecisionBoundaryViz } from "./regression/decision-boundary-viz"
import { LossShapesViz } from "./regression/loss-shapes-viz"
import { ContourScalingViz } from "./regression/scaling-viz"
import { SurfaceGradientViz } from "./surface/surface-viz"
import { PcaProjectionViz } from "./unsupervised/pca-viz"
import {
  ClusterCompareViz,
  DensityThresholdViz,
  KMeansStepperViz,
  MatrixFactorViz,
  PseudoLabelRoundsViz,
} from "./unsupervised/unsupervised-viz"
import { VectorViz } from "./vectors/vector-viz"
import { ClipMatrixViz, DiffusionSliderViz, LatentSpaceWalkViz } from "./generative/generative-viz"
import { PatchEmbedViz } from "./generative/patch-viz"
import { GridWorldViz, PpoClipViz } from "./rl/rl-viz"
import { EmbeddingSpaceViz } from "./sequence/embedding-viz"
import {
  AlignmentHeatmapViz,
  AttentionBasicViz,
  FamilyTreeViz,
  LstmGatesViz,
  RnnUnrollViz,
} from "./sequence/sequence-viz"
import {
  LowRankMatrixViz,
  MapCalculatorViz,
  NgramOverlapViz,
  QuantHistogramViz,
} from "./efficient/efficient-viz"
import { ConvVolumeViz } from "./vision/conv-viz"
import { ArchGalleryViz, FeatureMapViewerViz, IouNmsViz, UNetDiagramViz } from "./vision/vision-viz"

export const viz = {
  LearningTypesViz,
  DataSplitterViz,
  VectorViz,
  SurfaceGradientViz,
  EntropyViz,
  TrainingLoopViz,
  RecipeViz,
  CostBowlViz,
  DescentOnSurfaceViz,
  ContourScalingViz,
  DecisionBoundaryViz,
  LossShapesViz,
  BiasVarianceViz,
  ConfusionMatrixViz,
  ThresholdRocPrViz,
  ResidualViz,
  KFoldViz,
  KnnViz,
  BayesUpdateViz,
  MarginExplorerViz,
  KernelLiftViz,
  TreeSplitBuilderViz,
  BaggingVotesViz,
  BoostingResidualsViz,
  GbmCompareViz,
  KMeansStepperViz,
  ClusterCompareViz,
  PcaProjectionViz,
  DensityThresholdViz,
  MatrixFactorViz,
  PseudoLabelRoundsViz,
  ActivationGalleryViz,
  AutogradGraphViz,
  ForwardPassStepperViz,
  BackpropFlowViz,
  OptimizerRaceViz,
  GradientFlowDepthViz,
  DropoutMaskViz,
  LossCurveDoctorViz,
  FreezeLayersViz,
  ConvVolumeViz,
  FeatureMapViewerViz,
  ArchGalleryViz,
  IouNmsViz,
  UNetDiagramViz,
  PatchEmbedViz,
  ClipMatrixViz,
  LatentSpaceWalkViz,
  DiffusionSliderViz,
  GridWorldViz,
  PpoClipViz,
  RnnUnrollViz,
  LstmGatesViz,
  EmbeddingSpaceViz,
  AlignmentHeatmapViz,
  AttentionBasicViz,
  FamilyTreeViz,
  LowRankMatrixViz,
  QuantHistogramViz,
  MapCalculatorViz,
  NgramOverlapViz,
}
