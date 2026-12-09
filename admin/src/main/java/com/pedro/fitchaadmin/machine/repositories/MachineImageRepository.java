package com.pedro.fitchaadmin.machine.repositories;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.pedro.fitchaadmin.machine.entities.MachineImage;

public interface MachineImageRepository extends JpaRepository<MachineImage, Long> {
    List<MachineImage> findByMachineIdOrderByPositionAscIdAsc(String machineId);

    List<MachineImage> findByMachineIdInOrderByMachineIdAscPositionAscIdAsc(Collection<String> machineIds);

    void deleteByMachineId(String machineId);
}
