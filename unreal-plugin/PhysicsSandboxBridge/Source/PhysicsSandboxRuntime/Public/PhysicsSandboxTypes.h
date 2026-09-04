// Copyright Physics Playground Platform. All Rights Reserved.

#pragma once

#include "CoreMinimal.h"
#include "PhysicsSandboxTypes.generated.h"

// ============================================================================
// 1. Math & Transform Defs
// ============================================================================

USTRUCT(BlueprintType)
struct FSimVec3
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float X = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float Y = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float Z = 0.0f;

	FVector ToFVector() const { return FVector(X, Y, Z); }
};

USTRUCT(BlueprintType)
struct FSimQuat
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float X = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float Y = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float Z = 0.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float W = 1.0f;

	FQuat ToFQuat() const { return FQuat(X, Y, Z, W); }
};

USTRUCT(BlueprintType)
struct FSimTransform
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimVec3 Position;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimQuat Rotation;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimVec3 Scale;
};

// ============================================================================
// 2. Metadata
// ============================================================================

USTRUCT(BlueprintType)
struct FSimProjectMetadata
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString SchemaVersion = TEXT("1.0.0");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString ProjectId;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString ProjectName;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString CoordinateSystem = TEXT("Y_UP_RIGHT_HANDED");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString UnitScale = TEXT("METERS");

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimVec3 Gravity;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float FixedTimeStep = 0.016667f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	int32 MaxSubSteps = 4;
};

// ============================================================================
// 3. Physics Representation
// ============================================================================

UENUM(BlueprintType)
enum class ESimPhysicsBodyType : uint8
{
	Dynamic UMETA(DisplayName = "Dynamic"),
	Kinematic UMETA(DisplayName = "Kinematic"),
	Static UMETA(DisplayName = "Static")
};

UENUM(BlueprintType)
enum class ESimColliderShapeType : uint8
{
	Box UMETA(DisplayName = "Box"),
	Sphere UMETA(DisplayName = "Sphere"),
	Capsule UMETA(DisplayName = "Capsule"),
	Cylinder UMETA(DisplayName = "Cylinder"),
	ConvexHull UMETA(DisplayName = "Convex Hull"),
	TriangleMesh UMETA(DisplayName = "Triangle Mesh"),
	BVHMesh UMETA(DisplayName = "BVH Mesh")
};

USTRUCT(BlueprintType)
struct FSimColliderShapeParams
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimVec3 BoxExtents;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float SphereRadius = 0.5f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float CapsuleRadius = 0.5f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float CapsuleHalfHeight = 1.0f;
};

USTRUCT(BlueprintType)
struct FSimColliderDef
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString ShapeType; // BOX, SPHERE, CAPSULE, etc.

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimColliderShapeParams ShapeParams;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimTransform LocalTransform;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString MaterialId;
};

USTRUCT(BlueprintType)
struct FSimPhysicsBodyDef
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Name;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString BodyType; // DYNAMIC, KINEMATIC, STATIC

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float Mass = 1.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float LinearDamping = 0.05f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float AngularDamping = 0.05f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	TArray<FString> ColliderIds;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float MaxLinearVelocity = 3.8f; // Bannon law clamp
};

USTRUCT(BlueprintType)
struct FSimConstraintDef
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Name;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Type; // FIXED, DISTANCE, REVOLUTE_HINGE, SPHERICAL_BALL_SOCKET

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString BodyAId;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString BodyBId;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimVec3 PivotA;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimVec3 PivotB;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float Stiffness = 1e7f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float Damping = 10.0f;
};

// ============================================================================
// 4. Scenario Objects & Telemetry
// ============================================================================

USTRUCT(BlueprintType)
struct FSimScenarioObjectDef
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Name;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString BodyId;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimTransform InitialTransform;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	bool bIsVisible = true;
};

USTRUCT(BlueprintType)
struct FSimBenchmarkMetrics
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	float TargetFramerate = 60.0f;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	int32 ExpectedBodyCount = 0;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	int32 ExpectedConstraintCount = 0;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	int32 BenchmarkSteps = 300;
};

USTRUCT(BlueprintType)
struct FSimBenchmarkScenarioDef
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Id;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Name;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FString Description;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	TArray<FSimScenarioObjectDef> Objects;

	UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "Simulation")
	FSimBenchmarkMetrics Metrics;
};
