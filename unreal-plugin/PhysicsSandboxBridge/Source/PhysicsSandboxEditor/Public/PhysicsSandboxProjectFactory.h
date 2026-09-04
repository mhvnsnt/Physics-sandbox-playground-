// Copyright Physics Playground Platform. All Rights Reserved.

#pragma once

#include "CoreMinimal.h"
#include "Factories/Factory.h"
#include "PhysicsSandboxProjectFactory.generated.h"

UCLASS()
class PHYSICSSANDBOXEDITOR_API UPhysicsSandboxProjectFactory : public UFactory
{
	GENERATED_BODY()

public:
	UPhysicsSandboxProjectFactory();

	virtual UObject* FactoryCreateText(
		UClass* InClass,
		UObject* InParent,
		FName InName,
		EObjectFlags Flags,
		UObject* Context,
		const TCHAR* Type,
		const TCHAR*& Buffer,
		const TCHAR* BufferEnd,
		FFeedbackContext* Warn
	) override;

	virtual bool FactoryCanImport(const FString& Filename) override;
};
