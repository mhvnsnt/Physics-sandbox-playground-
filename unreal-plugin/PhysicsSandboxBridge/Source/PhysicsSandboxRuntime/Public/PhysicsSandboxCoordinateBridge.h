// Copyright Physics Playground Platform. All Rights Reserved.

#pragma once

#include "CoreMinimal.h"

/**
 * Coordinate Frame Transformation Bridge
 * 
 * Maps between:
 * - Web / Three.js / Rapier / Jolt: Meters, Y-up, Right-Handed (+X Right, +Y Up, +Z Forward)
 * - Unreal Engine 5 / Chaos: Centimeters, Z-up, Left-Handed (+X Forward, +Y Right, +Z Up)
 */
namespace PhysicsSandboxBridge
{
	static constexpr float UE_SCALE_CM = 100.0f;
	static constexpr float INV_UE_SCALE = 0.01f;

	/**
	 * Convert Web Vector (m, Y-up) to Unreal Vector (cm, Z-up)
	 */
	FORCEINLINE FVector WebToUnrealVector(float WebX, float WebY, float WebZ)
	{
		// Web: (X right, Y up, Z fwd) -> UE: (X fwd, Y right, Z up) in cm
		return FVector(WebZ * UE_SCALE_CM, WebX * UE_SCALE_CM, WebY * UE_SCALE_CM);
	}

	FORCEINLINE FVector WebToUnrealVector(const FVector& WebVec)
	{
		return WebToUnrealVector(WebVec.X, WebVec.Y, WebVec.Z);
	}

	/**
	 * Convert Unreal Vector (cm, Z-up) to Web Vector (m, Y-up)
	 */
	FORCEINLINE FVector UnrealToWebVector(const FVector& UEVec)
	{
		return FVector(UEVec.Y * INV_UE_SCALE, UEVec.Z * INV_UE_SCALE, UEVec.X * INV_UE_SCALE);
	}

	/**
	 * Convert Web Quaternion (Y-up RHS) to Unreal Quaternion (Z-up LHS)
	 */
	FORCEINLINE FQuat WebToUnrealQuat(float QX, float QY, float QZ, float QW)
	{
		// Axis components swap Y <-> Z; W preserved; normalized
		return FQuat(QX, QZ, QY, QW).GetNormalized();
	}

	FORCEINLINE FQuat WebToUnrealQuat(const FQuat& WebQuat)
	{
		return WebToUnrealQuat(WebQuat.X, WebQuat.Y, WebQuat.Z, WebQuat.W);
	}

	/**
	 * Convert Unreal Quaternion (Z-up LHS) to Web Quaternion (Y-up RHS)
	 */
	FORCEINLINE FQuat UnrealToWebQuat(const FQuat& UEQuat)
	{
		return FQuat(UEQuat.X, UEQuat.Z, UEQuat.Y, UEQuat.W).GetNormalized();
	}

	/**
	 * Convert Web Transform to Unreal Transform
	 */
	FORCEINLINE FTransform WebToUnrealTransform(const FVector& Pos, const FQuat& Rot, const FVector& Scale)
	{
		FVector UEPos = WebToUnrealVector(Pos);
		FQuat UERot = WebToUnrealQuat(Rot);
		FVector UEScale = FVector(Scale.Z, Scale.X, Scale.Y);
		return FTransform(UERot, UEPos, UEScale);
	}
}
